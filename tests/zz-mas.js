/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
(() => { const out = []; const px = () => { const a = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, a); };
 initAudio(); GS.meta.tutDone = true; begin(); px(); const n = () => { let t = __now(); buildMasonry(); const js = __now() - t; px(); return Math.round(js) + '+' + Math.round(__now() - t - js); };
 out.push(n(), n()); 
 const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); let sum = []; for (const s of [WALLS, ROOFS]) for (const k of ['a', 'n']) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s[k], 0); const H = s.h, a = new Uint8Array(2048 * H * 4); gl.readPixels(0, 0, 2048, H, gl.RGBA, gl.UNSIGNED_BYTE, a); let h = 2166136261, c = 0; for (let i = 0; i < a.length; i++) { h = Math.imul(h ^ a[i], 16777619); if (i % 4 === 3 && a[i]) c++; } sum.push((h >>> 0) + ':' + c + '/' + a.length / 4); }
 return out.concat(sum).join(' | '); })()
