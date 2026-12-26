/*!
 * (C) Ionic http://ionicframework.com - MIT License
 */
import{e as o,w as s}from"./p-phg7_f5q.js";import{a as t,s as r}from"./p-4ABzSWGq.js";import{c as a}from"./p-DlxtT8ee.js";import"./p-Dj4J3LkD.js";const e=()=>{const e=window;e.addEventListener("statusTap",()=>{o(()=>{const o=document.elementFromPoint(e.innerWidth/2,e.innerHeight/2);if(!o)return;const p=t(o);p&&new Promise(o=>a(p,o)).then(()=>{s(async()=>{p.style.setProperty("--overflow","hidden"),await r(p,300),p.style.removeProperty("--overflow")})})})})};export{e as startStatusTap}