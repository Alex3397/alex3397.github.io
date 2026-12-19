var d = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20], p = 2, q = 1, x0 = 0, y0 = 0, tB = 0, cv = document.getElementById("cv"), cx = cv.getContext("2d"), tx = document.getElementById("tx"), bg = document.getElementById("bg"), cache = {}, idA = 0, temaAtual = coresFundoPadrao(), pararRaios = function () { };
function coresFundoPadrao() { return { c1: "#dfc06c", c2: "#56c8e5" } }
var pals = [{ f: [.18, .39, .62], d: "#a9e3ff", b: "#133451" }, { f: [.38, .19, .55], d: "#e1c4ff", b: "#31164b" }, { f: [.63, .32, .13], d: "#ffe0a3", b: "#58300d" }, { f: [.15, .43, .37], d: "#b2ffe6", b: "#0d463c" }];
var coresFundo = [
    { bg: "#0b0810", c1: "#dfc06c", c2: "#56c8e5", c3: "#d97be5" },
    { bg: "#16050a", c1: "#ff545d", c2: "#ffd656", c3: "#ff9e7d" },
    { bg: "#0d0618", c1: "#c887ff", c2: "#56e5c8", c3: "#ff85c0" },
    { bg: "#05140d", c1: "#56e58c", c2: "#dfc06c", c3: "#56b8e5" },
    { bg: "#06101a", c1: "#56e5e5", c2: "#a387ff", c3: "#87ffd6" },
    { bg: "#170d05", c1: "#ffd656", c2: "#ff6b56", c3: "#b8ff56" }
];
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]] } function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] }
function norm(v) { var t = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); return [v[0] / t, v[1] / t, v[2] / t] }
function mod3D(l) {
    if (cache[l]) return cache[l]; var phi = (1 + Math.sqrt(5)) / 2, v = [], i, j, a, b, c;
    if (l === 4) v = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
    else if (l === 6 || l === 12) { for (i = -1; i <= 1; i += 2)for (j = -1; j <= 1; j += 2)for (a = -1; a <= 1; a += 2)v.push([i, j, a]); if (l === 12) for (i = -1; i <= 1; i += 2)for (j = -1; j <= 1; j += 2) { v.push([0, i / phi, j * phi], [i / phi, j * phi, 0], [j * phi, 0, i / phi]) } }
    else if (l === 8) v = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    else if (l === 20) { for (i = -1; i <= 1; i += 2)for (j = -1; j <= 1; j += 2)v.push([0, i, j * phi], [i, j * phi, 0], [j * phi, 0, i]) }
    else if (l === 2) { for (i = -1; i <= 1; i += 2)for (j = 0; j < 16; j++) { a = j * Math.PI * 2 / 16; v.push([Math.cos(a), Math.sin(a), i * .12]) } }
    else { var eq = l / 2; v.push([0, 0, 1.15], [0, 0, -1.15]); for (j = 0; j < eq; j++) { a = j * Math.PI * 2 / eq; v.push([Math.cos(a), Math.sin(a), 0]) } }
    var fm = {}, fc = [], tol = 1e-5;
    for (a = 0; a < v.length - 2; a++)for (b = a + 1; b < v.length - 1; b++)for (c = b + 1; c < v.length; c++) { var n = cross(sub(v[b], v[a]), sub(v[c], v[a])); if (Math.sqrt(dot(n, n)) < tol) continue; n = norm(n); var pos = false, neg = false, ix = []; for (i = 0; i < v.length; i++) { var dist = dot(sub(v[i], v[a]), n); if (dist > tol) pos = true; if (dist < -tol) neg = true; if (Math.abs(dist) < tol) ix.push(i) } if (pos && neg) continue; if (dot(n, v[a]) < 0) n = [-n[0], -n[1], -n[2]]; var key = ix.join(","); if (fm[key]) continue; fm[key] = 1; var cen = [0, 0, 0]; for (i = 0; i < ix.length; i++)for (j = 0; j < 3; j++)cen[j] += v[ix[i]][j] / ix.length; var ex = norm(sub(v[ix[0]], cen)), ey = cross(n, ex); ix.sort(function (p1, p2) { var d1 = sub(v[p1], cen), d2 = sub(v[p2], cen); return Math.atan2(dot(d1, ey), dot(d1, ex)) - Math.atan2(dot(d2, ey), dot(d2, ex)) }); fc.push({ ix: ix, n: n, cen: cen }) }
    if (l === 2) fc.sort(function (x, y) { return y.ix.length - x.ix.length }); var f0 = fc[0], ox = norm(sub(v[f0.ix[0]], f0.cen)), oy = cross(f0.n, ox), ori = function (pt) { return [dot(pt, ox), dot(pt, oy), dot(pt, f0.n)] }, raio = 0; for (i = 0; i < v.length; i++)raio = Math.max(raio, Math.sqrt(dot(v[i], v[i]))); var res = { v: v.map(function (pt) { var o = ori(pt); return [o[0] / raio, o[1] / raio, o[2] / raio] }), f: fc.map(function (f, k) { return { ix: f.ix, n: ori(f.n), num: l === 2 && k > 1 ? null : k + 1 } }) }; cache[l] = res; return res
}
for (var m = 0; m < d.length; m++)mod3D(d[m]);
function rot(pt, ax, ay, az) { var cx1 = Math.cos(ax), sx1 = Math.sin(ax), cy1 = Math.cos(ay), sy1 = Math.sin(ay), cz1 = Math.cos(az), sz1 = Math.sin(az), y1 = pt[1] * cx1 - pt[2] * sx1, z1 = pt[1] * sx1 + pt[2] * cx1, x2 = pt[0] * cy1 + z1 * sy1, z2 = -pt[0] * sy1 + z1 * cy1; return [x2 * cz1 - y1 * sz1, x2 * sz1 + y1 * cz1, z2] }
function draw(o, pr) {
    var l = o.l, val = o.v, cr = o.c, s = o.s, mod = mod3D(l), ease = 1 - Math.pow(1 - pr, 1.5), rest = 1 - ease, ax = rest * (Math.PI * 4 + o.f), ay = rest * (Math.PI * 5 + o.f), az = rest * (Math.PI * 2 + o.f), verts = mod.v.map(function (pt) { return rot(pt, ax, ay, az) }), salto = Math.abs(Math.sin(pr * Math.PI * 2.5)) * rest * 8 * s, px = o.x, py = o.y - salto, pal = pals[Math.floor(l / 2) % pals.length];
    cx.fillStyle = "rgba(0,0,0," + (0.4 - salto * 0.015) + ")"; cx.beginPath(); cx.ellipse(o.x, o.y + 36 * s, 32 * s - salto, 6 * s, 0, 0, Math.PI * 2); cx.fill();
    var vis = mod.f.map(function (fc) { var ng = rot(fc.n, ax, ay, az), prof = 0; for (var i = 0; i < fc.ix.length; i++)prof += verts[fc.ix[i]][2] / fc.ix.length; return { ix: fc.ix, num: fc.num, ng: ng, prof: prof } }).filter(function (fc) { return fc.ng[2] > 0.001 }).sort(function (a, b) { return a.prof - b.prof });
    for (var i = 0; i < vis.length; i++) {
        var fc = vis[i], pts = fc.ix.map(function (k) { var pt = verts[k], per = 3.8 / (3.8 - pt[2]); return [px + pt[0] * 44 * s * per, py - pt[1] * 44 * s * per] }), luz = Math.max(0, Math.min(1, 0.58 + fc.ng[1] * 0.22 + fc.ng[0] * 0.12)), cor = Math.round(155 + luz * 85), rf = pr === 1 && fc.num === 1;
        cx.beginPath(); for (var j = 0; j < pts.length; j++)j ? cx.lineTo(pts[j][0], pts[j][1]) : cx.moveTo(pts[j][0], pts[j][1]); cx.closePath();
        cx.fillStyle = cr ? (rf ? "#ff8585" : "rgb(" + Math.round(cor * .8) + "," + Math.round(cor * .16) + "," + Math.round(cor * .2) + ")") : (rf ? pal.d : "rgb(" + Math.round(cor * pal.f[0]) + "," + Math.round(cor * pal.f[1]) + "," + Math.round(cor * pal.f[2]) + ")"); cx.fill();
        cx.strokeStyle = cr ? "#66000d" : pal.b; cx.lineWidth = (rf ? 2 : 1.4) * s; cx.stroke();
        var fcx = 0, fcy = 0; for (j = 0; j < pts.length; j++) { fcx += pts[j][0] / pts.length; fcy += pts[j][1] / pts.length }
        cx.strokeStyle = rf ? "rgba(50,20,25,0.35)" : "rgba(255,232,175,0.32)"; cx.lineWidth = 0.8 * s; cx.beginPath();
        for (j = 0; j < pts.length; j++) { var nx = pts[(j + 1) % pts.length]; cx.moveTo(fcx + (pts[j][0] - fcx) * 0.68, fcy + (pts[j][1] - fcy) * 0.68); cx.lineTo(fcx + (nx[0] - fcx) * 0.68, fcy + (nx[1] - fcy) * 0.68) } cx.closePath(); cx.stroke();
        if (fc.num !== null && fc.ng[2] >= 0.3) { var num = fc.num === 1 ? val : fc.num === val ? 1 : fc.num; cx.fillStyle = rf && !cr ? "#281c30" : "#fff3e8"; cx.font = "bold " + Math.max(8, Math.round((rf ? 18 : l >= 14 ? 11 : 14) * s)) + "px Georgia"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText(num, fcx, fcy) }
    }
    if (pr === 1) { var bw = 34 * s, bh = 22 * s, by = o.y + 34 * s; cx.fillStyle = "#520018"; cx.fillRect(o.x - bw / 2, by, bw, bh); cx.strokeStyle = cr ? "#ff8585" : "#f4d276"; cx.lineWidth = 1.8 * s; cx.strokeRect(o.x - bw / 2, by, bw, bh); cx.fillStyle = "#fff8df"; cx.font = "bold " + Math.max(10, Math.round(17 * s)) + "px Georgia"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText(val, o.x, by + bh / 2) }
}
function iniciarFundo() {
    var tema = temaAtual = coresFundo[Math.floor(Math.random() * coresFundo.length)];
    document.documentElement.style.background = tema.bg;
    document.body.style.background = tema.bg;
    tx.style.color = tema.c1;
    criarMolduraCircular(tema);

    var n = Math.floor(Math.random() * 33) + 1,
        k = (n < 10 ? "0" + n : n),
        r = new XMLHttpRequest();
    r.open("GET", "imagens/rituais/colecao/ritual-" + k + ".svg?v=" + Date.now(), true);
    r.onload = function () {
        if (r.status === 200) {
            bg.innerHTML = r.responseText;
            var el = bg.querySelector("svg");
            if (el) {
                el.style.color = tema.c1;
                el.style.fill = tema.c1;
                el.style.stroke = tema.c1;
            }
            var ps = bg.querySelectorAll("path,circle,rect,polygon,ellipse,line,g");
            for (var i = 0; i < ps.length; i++) {
                if (ps[i].getAttribute("fill") !== "none") ps[i].style.fill = tema.c1;
                if (ps[i].getAttribute("stroke")) ps[i].style.stroke = tema.c1;
            }
        }
    };
    r.send();
}

function hexParaRgb(hex) {
    var c = hex.replace("#", "");
    return parseInt(c.substr(0, 2), 16) + ", " + parseInt(c.substr(2, 2), 16) + ", " + parseInt(c.substr(4, 2), 16);
}

// Dados críticos soltam raios com as cores do tema sorteado para o fundo.
function raiosCriticos(dados) {
    pararRaios();
    pararRaios = function () { };
    if (typeof window.iniciarRaiosCritico !== "function") return;
    var area = document.getElementById("raios");
    var impactos = dados.filter(function (a) { return a.c }).map(function (a) {
        return { x: a.x, y: a.y, raio: 44 * a.s, cor: hexParaRgb(temaAtual.c1), realce: hexParaRgb(temaAtual.c2) };
    });
    if (impactos.length) pararRaios = window.iniciarRaiosCritico(area, impactos, null);
}

function roll(an) {
    cancelAnimationFrame(idA); pararRaios(); pararRaios = function () { }; var W = cv.width = window.innerWidth, H = cv.height = window.innerHeight, mx = W / 2, my = H / 2 + 10, rm = Math.min(W, H) / 2 - 14, l = d[p], s = q === 1 ? 1.55 : q <= 3 ? 1.1 : 0.9, rd = 40 * s, arr = [], sum = 0, cr = false;
    for (var k = 0; k < q; k++) { var v = Math.floor(Math.random() * l) + 1; sum += v; if (v === l) cr = true; var ap = k * Math.PI * 2 / q - Math.PI / 2, di = q === 1 ? 0 : rd * 1.35, av = Math.random() * Math.PI * 2, vl = an ? 420 : 0; arr.push({ l: l, v: an ? v : "d" + l, c: an && v === l, s: s, f: k, x: mx + Math.cos(ap) * di, y: my + Math.sin(ap) * di, vx: Math.cos(av) * vl, vy: Math.sin(av) * vl }) }
    if (!an) { tx.textContent = q + "d" + l; cx.clearRect(0, 0, W, H); for (var i = 0; i < arr.length; i++)draw(arr[i], 1); return }
    var t0 = Date.now(), u = t0; function step() {
        var now = Date.now(), dt = Math.min(.033, (now - u) / 1000); u = now; var pr = Math.min(1, (now - t0) / 950), fr = Math.pow(.25, dt);
        for (var i = 0; i < arr.length; i++) { var a = arr[i]; a.x += a.vx * dt; a.y += a.vy * dt; a.vx *= fr; a.vy *= fr; var dx = a.x - mx, dy = a.y - my, ds = Math.sqrt(dx * dx + dy * dy), lm = rm - rd; if (ds > lm && ds > 0) { var nx = dx / ds, ny = dy / ds; a.x = mx + nx * lm; a.y = my + ny * lm; var vn = a.vx * nx + a.vy * ny; if (vn > 0) { a.vx -= 1.8 * vn * nx; a.vy -= 1.8 * vn * ny } } }
        for (i = 0; i < arr.length; i++)for (var j = i + 1; j < arr.length; j++) { var b1 = arr[i], b2 = arr[j], dx = b2.x - b1.x, dy = b2.y - b1.y, ds = Math.sqrt(dx * dx + dy * dy), md = rd * 2.1; if (ds < md) { var nx = ds ? dx / ds : 1, ny = ds ? dy / ds : 0, ov = (md - ds) / 2; b1.x -= nx * ov; b1.y -= ny * ov; b2.x += nx * ov; b2.y += ny * ov; var ap = (b2.vx - b1.vx) * nx + (b2.vy - b1.vy) * ny; if (ap < 0) { var im = -.9 * ap; b1.vx -= im * nx; b1.vy -= im * ny; b2.vx += im * nx; b2.vy += im * ny } } }
        cx.clearRect(0, 0, W, H); for (i = 0; i < arr.length; i++)draw(arr[i], pr); if (pr < 1) idA = requestAnimationFrame(step); else { tx.textContent = q + "d" + l + (q > 1 ? " = " + sum : ""); if (navigator.vibrate) navigator.vibrate(cr ? [80, 40, 80] : 35); if (cr) raiosCriticos(arr) }
    } step()
}
function stepD(dir) {
    var now = Date.now();
    if (now - tB < 40) return;
    tB = now;
    p = Math.min(9, Math.max(0, p + dir));
    roll(false);
}

function handleTouchStart(e) {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    if (e.touches && e.touches.length > 0) {
        x0 = e.touches[0].clientX;
        y0 = e.touches[0].clientY;
    }
}

function handleTouchMove(e) {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
}

function handleTouchEnd(e) {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    if (!e.changedTouches || e.changedTouches.length === 0) return;

    var dx = e.changedTouches[0].clientX - x0;
    var dy = e.changedTouches[0].clientY - y0;

    if (Math.hypot(dx, dy) > 30) {
        if (Math.abs(dx) > Math.abs(dy)) {
            stepD(dx > 0 ? 1 : -1);
        } else {
            q = Math.min(6, Math.max(1, q + (dy < 0 ? 1 : -1)));
            roll(false);
        }
    } else {
        roll(true);
    }
}

document.addEventListener("touchstart", handleTouchStart, { passive: false, capture: true });
document.addEventListener("touchmove", handleTouchMove, { passive: false, capture: true });
document.addEventListener("touchend", handleTouchEnd, { passive: false, capture: true });

var lastScroll = 1500;
var ignorarScroll = false;

window.addEventListener("load", function () {
    window.focus();
    window.scrollTo(0, lastScroll);
});

window.addEventListener("scroll", function () {
    if (ignorarScroll) return;
    var cur = window.pageYOffset || document.documentElement.scrollTop;
    var diff = cur - lastScroll;

    if (Math.abs(diff) > 2) {
        stepD(diff > 0 ? 1 : -1);
        ignorarScroll = true;
        window.scrollTo(0, 1500);
        lastScroll = 1500;
        setTimeout(function () { ignorarScroll = false; }, 30);
    }
}, { passive: true });

document.addEventListener("rotarydetent", function (e) {
    var dir = e.detail && e.detail.direction;
    if (dir === "CW") stepD(1);
    else if (dir === "CCW") stepD(-1);
}, false);

window.addEventListener("wheel", function (e) {
    var v = e.deltaY || e.deltaX;
    if (v) stepD(v > 0 ? 1 : -1);
}, { passive: true });

window.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") stepD(1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") stepD(-1);
});

iniciarFundo();
roll(false);

function criarMolduraCircular(tema) {
    var moldura = document.getElementById("moldura");
    if (!moldura) return;
    moldura.innerHTML = "";

    var trio = [tema.c1, tema.c2, tema.c3];
    var letras = "abcdefghijklmnopqrstuvwxyz".split("");
    var W = window.innerWidth, H = window.innerHeight;
    var cx = W / 2, cy = H / 2;
    var raio = Math.min(W, H) / 2 - 18;

    letras.forEach(function (letra, i) {
        var corAtual = trio[i % 3]; // Alterna entre c1, c2 e c3 a cada sigilo

        var angulo = (i / letras.length) * Math.PI * 2 - Math.PI / 2;
        var x = cx + Math.cos(angulo) * raio;
        var y = cy + Math.sin(angulo) * raio;
        var rotacao = (angulo * 180 / Math.PI) + 90;

        var item = document.createElement("div");
        item.className = "simbolo-arco";
        item.style.left = x + "px";
        item.style.top = y + "px";
        item.style.transform = "rotate(" + rotacao + "deg)";
        moldura.appendChild(item);

        var r = new XMLHttpRequest();
        r.open("GET", "imagens/rituais/alfabeto/simbolo-" + letra + ".svg", true);
        r.onload = function () {
            if (r.status === 200) {
                item.innerHTML = r.responseText;
                var svg = item.querySelector("svg");
                if (svg) {
                    svg.style.fill = corAtual;
                    svg.style.stroke = corAtual;
                }
                var paths = item.querySelectorAll("path,circle,rect,polygon,ellipse,line,g");
                for (var j = 0; j < paths.length; j++) {
                    if (paths[j].getAttribute("fill") !== "none") paths[j].style.fill = corAtual;
                    if (paths[j].getAttribute("stroke")) paths[j].style.stroke = corAtual;
                }
            }
        };
        r.send();
    });
}

function inverterCorHex(hex) {
    var c = hex.replace("#", "");
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    var r = (255 - parseInt(c.substr(0, 2), 16)).toString(16);
    var g = (255 - parseInt(c.substr(2, 2), 16)).toString(16);
    var b = (255 - parseInt(c.substr(4, 2), 16)).toString(16);
    return "#" + ("0" + r).slice(-2) + ("0" + g).slice(-2) + ("0" + b).slice(-2);
}