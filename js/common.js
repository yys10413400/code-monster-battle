// 화면들이 함께 쓰는 것들
const PENCILS = ['#F0301A', '#2F86FF', '#FFB800', '#1FB573', '#9257F0', '#FF6BA6', '#12B5CC', '#BD6A2C'];
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };
