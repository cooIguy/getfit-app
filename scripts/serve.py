import datetime
import ipaddress
import json
import socket
import ssl
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import ExtendedKeyUsageOID, NameOID

ROOT = Path(__file__).resolve().parents[1]
CERT_DIR = ROOT / "certs"
PRECACHE = ROOT / "precache.json"
SKIP_DIRS = {"certs", "node_modules", ".git", "scripts", "__pycache__"}
CA_KEY = CERT_DIR / "getfit-ca.key"
CA_CERT = CERT_DIR / "getfit-ca.crt"
SERVER_KEY = CERT_DIR / "getfit-server.key"
SERVER_CERT = CERT_DIR / "getfit-server.crt"
HTTP_PORT = 4173
HTTPS_PORT = 8443


def lan_ips():
    found = {"127.0.0.1"}
    hostname = socket.gethostname()
    try:
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            found.add(info[4][0])
    except socket.gaierror:
        pass
    probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        probe.connect(("8.8.8.8", 80))
        found.add(probe.getsockname()[0])
    except OSError:
        pass
    finally:
        probe.close()
    return sorted(ip for ip in found if not ip.startswith("169.254."))


def write_key(path, key):
    path.write_bytes(
        key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.TraditionalOpenSSL,
            encryption_algorithm=serialization.NoEncryption(),
        )
    )


def load_key(path):
    return serialization.load_pem_private_key(path.read_bytes(), password=None)


def load_cert(path):
    return x509.load_pem_x509_certificate(path.read_bytes())


def write_precache():
    files = ["./"]
    for path in sorted(ROOT.rglob("*")):
        if not path.is_file():
            continue
        relative = path.relative_to(ROOT)
        if relative.parts[0] in SKIP_DIRS or path.suffix == ".key" or path.name == "precache.json":
            continue
        if relative.parts[0] == "vendor" or relative.suffix in {".html", ".css", ".js", ".json", ".webmanifest", ".png", ".svg"}:
            files.append("./" + relative.as_posix())
    PRECACHE.write_text(json.dumps(files, indent=2), encoding="utf-8")


def ensure_certs():
    CERT_DIR.mkdir(exist_ok=True)
    ips = lan_ips()
    if CA_KEY.exists() and CA_CERT.exists() and SERVER_KEY.exists() and SERVER_CERT.exists():
        cert = load_cert(SERVER_CERT)
        sans = cert.extensions.get_extension_for_class(x509.SubjectAlternativeName).value
        have = {str(item.value) for item in sans}
        has_aki = any(isinstance(ext.value, x509.AuthorityKeyIdentifier) for ext in cert.extensions)
        if has_aki and all(ip in have for ip in ips) and "localhost" in have:
            return ips

    ca_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    subject = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "GetFit local CA")])
    now = datetime.datetime.now(datetime.timezone.utc)
    ca_cert = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(subject)
        .public_key(ca_key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - datetime.timedelta(days=1))
        .not_valid_after(now + datetime.timedelta(days=3650))
        .add_extension(x509.BasicConstraints(ca=True, path_length=0), critical=True)
        .add_extension(x509.KeyUsage(digital_signature=True, key_cert_sign=True, crl_sign=True, content_commitment=False, key_encipherment=False, data_encipherment=False, key_agreement=False, encipher_only=False, decipher_only=False), critical=True)
        .add_extension(x509.SubjectKeyIdentifier.from_public_key(ca_key.public_key()), critical=False)
        .sign(ca_key, hashes.SHA256())
    )

    server_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    alt_names = [x509.DNSName("localhost")]
    for ip in ips:
        alt_names.append(x509.IPAddress(ipaddress.ip_address(ip)))
    server_cert = (
        x509.CertificateBuilder()
        .subject_name(x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "GetFit meals")]))
        .issuer_name(ca_cert.subject)
        .public_key(server_key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - datetime.timedelta(days=1))
        .not_valid_after(now + datetime.timedelta(days=825))
        .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
        .add_extension(x509.SubjectAlternativeName(alt_names), critical=False)
        .add_extension(x509.ExtendedKeyUsage([ExtendedKeyUsageOID.SERVER_AUTH]), critical=False)
        .add_extension(x509.SubjectKeyIdentifier.from_public_key(server_key.public_key()), critical=False)
        .add_extension(x509.AuthorityKeyIdentifier.from_issuer_public_key(ca_key.public_key()), critical=False)
        .sign(ca_key, hashes.SHA256())
    )

    write_key(CA_KEY, ca_key)
    CA_CERT.write_bytes(ca_cert.public_bytes(serialization.Encoding.PEM))
    write_key(SERVER_KEY, server_key)
    SERVER_CERT.write_bytes(server_cert.public_bytes(serialization.Encoding.PEM))
    return ips


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".webmanifest": "application/manifest+json",
        ".js": "text/javascript",
        ".json": "application/json",
        ".crt": "application/x-x509-ca-cert",
        ".png": "image/png",
        ".css": "text/css",
        ".html": "text/html",
        ".svg": "image/svg+xml",
    }

    def do_GET(self):
        request_path = self.path.split("?", 1)[0]
        if request_path.endswith(".key") or request_path.rstrip("/") == "/certs":
            self.send_error(404, "Not found")
            return
        if request_path.startswith("/certs/") and request_path != "/certs/getfit-ca.crt":
            self.send_error(404, "Not found")
            return
        super().do_GET()

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, format, *args):
        print("[%s] %s" % (self.log_date_time_string(), format % args), flush=True)


class Server(ThreadingHTTPServer):
    address_family = socket.AF_INET6

    def server_bind(self):
        self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
        super().server_bind()


def serve(port, tls=False):
    server = Server(("::", port), partial(Handler, directory=str(ROOT)))
    if tls:
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(SERVER_CERT, SERVER_KEY)
        server.socket = context.wrap_socket(server.socket, server_side=True)
    server.serve_forever()


def main():
    write_precache()
    ips = ensure_certs()
    threading.Thread(target=serve, args=(HTTPS_PORT, True), daemon=True).start()
    print("GetFit meals", flush=True)
    print(f"This computer: http://localhost:{HTTP_PORT}", flush=True)
    for ip in ips:
        if ip != "127.0.0.1":
            print(f"Phone install: https://{ip}:{HTTPS_PORT}", flush=True)
            print(f"Phone certificate: http://{ip}:{HTTP_PORT}/certs/getfit-ca.crt", flush=True)
    serve(HTTP_PORT, False)


if __name__ == "__main__":
    main()
