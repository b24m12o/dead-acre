/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
(() => { const di = gl.getExtension('WEBGL_debug_renderer_info'); const out = [gl.getParameter(di.UNMASKED_RENDERER_WEBGL)]; const px = () => { const a = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, a); };
 for (let k = 0; k < 3; k++) { let t = __now(); const T = n => { px(); out.push(n + ' ' + Math.round(__now() - t)); t = __now(); }; px(); t = __now();
 initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = {}; begin(); out.push('js ' + Math.round(__now() - t)); T('begin'); GS.RUN.tut = null; GS.RUN.journey = true; GS.RUN.layout = 'clinic'; GS.RUN.district = 'town'; GS.RUN.stop = 1; newRun(); out.push('js ' + Math.round(__now() - t)); T('newRun'); GS.state = 'play'; GS.rsCap = 0.5; resize(); 
 for (let i = 0; i < 30; i++) { update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); } T('st'); render(); T('r1'); render(); T('r2'); }
 return out.join(' | '); })()
