// HSV: Farbton in Grad, Sättigung und Helligkeit jeweils von 0 bis 1.
export function ausHex(hex: string) {
  const rgb = parseInt(hex.slice(1), 16);
  const r = (rgb >> 16) / 255,
    g = ((rgb >> 8) & 255) / 255,
    b = (rgb & 255) / 255;
  const hell = Math.max(r, g, b);
  const span = hell - Math.min(r, g, b);
  let sektor = 0;
  if (span > 0) {
    if (hell === r) sektor = (g - b) / span;
    else if (hell === g) sektor = 2 + (b - r) / span;
    else sektor = 4 + (r - g) / span;
  }
  return {
    ton: (sektor * 60 + 360) % 360,
    satt: hell === 0 ? 0 : span / hell,
    hell,
  };
}
export function alsHex(ton: number, satt: number, hell: number) {
  const sektor = ton / 60;
  const chroma = hell * satt;
  const zwischen = chroma * (1 - Math.abs((sektor % 2) - 1));
  const rgb = [
    [chroma, zwischen, 0],
    [zwischen, chroma, 0],
    [0, chroma, zwischen],
    [0, zwischen, chroma],
    [zwischen, 0, chroma],
    [chroma, 0, zwischen],
  ][Math.floor(sektor) % 6]!;
  return (
    "#" +
    rgb
      .map((c) =>
        Math.round((c + (hell - chroma)) * 255)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

export const farbStil = `
.hdl-farbwaehler { margin: 0 0 14px; }
.hdl-farbwaehler__kopf { display:flex; align-items:center; gap:8px; margin-bottom:6px; }
.hdl-farbwaehler__kopf label { flex:1; }
.hdl-farbwaehler__muster { width:20px; height:20px; border-radius:3px; border:1px solid #fff8; }
.hdl-farbwaehler__kopf input { width:8ch; font:13px monospace; color:#f0f3ea; padding:4px 6px; background:#0e100e; border:1px solid #fff4; border-radius:3px; }
.hdl-farbwaehler input[aria-invalid=true] { border-color:#ffa978; }
.hdl-farbwaehler__feld { height:76px; position:relative; cursor:crosshair; touch-action:none;
 background:linear-gradient(transparent,black),linear-gradient(to right,white,transparent); border-radius:3px; }
.hdl-farbwaehler__feld span { position:absolute; pointer-events:none; width:9px; height:9px; border:2px solid white; box-shadow:0 0 0 1px black,inset 0 0 0 1px black; border-radius:50%; transform:translate(-50%,-50%); }
.hdl-farbwaehler input[type=range] { appearance:none; width:100%; margin:10px 0 0; height:12px; border-radius:6px; cursor:pointer; background:linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00); }
.hdl-farbwaehler input::-webkit-slider-thumb { appearance:none; width:10px; height:18px; border:2px solid white; border-radius:4px; background:#161916; box-shadow:0 0 0 1px black; }
.hdl-farbwaehler :focus-visible { outline:2px solid white; outline-offset:3px; }
`;

export function farbwaehler(
  doc: Document,
  name: string,
  titel: string,
  aendern: (hex: string) => void,
) {
  const gruppe = doc.createElement("div");
  gruppe.className = "hdl-farbwaehler";
  const kopf = doc.createElement("div");
  kopf.className = "hdl-farbwaehler__kopf";
  const label = doc.createElement("label");
  label.textContent = titel;
  const muster = doc.createElement("span");
  muster.className = "hdl-farbwaehler__muster";
  const hex = doc.createElement("input");
  hex.name = name;
  hex.id = "hdl-hex-" + name;
  label.htmlFor = hex.id;
  hex.spellcheck = false;
  hex.autocomplete = "off";
  hex.title = "Sechs Hex-Ziffern, zum Beispiel #e6ece0";
  hex.setAttribute("aria-label", titel + " in Hex");
  kopf.append(label, muster, hex);
  const feld = doc.createElement("div");
  feld.className = "hdl-farbwaehler__feld";
  feld.tabIndex = 0;
  feld.setAttribute("role", "group");
  feld.title =
    "Pfeiltasten links/rechts für Sättigung, oben/unten für Helligkeit";
  const punkt = doc.createElement("span");
  feld.append(punkt);
  const regler = doc.createElement("input");
  regler.type = "range";
  regler.name = name + "-ton";
  regler.max = "360";
  regler.setAttribute("aria-label", titel + " – Farbton");
  gruppe.append(kopf, feld, regler);

  let wert = "";
  let hsv = ausHex("#000000");
  function zeichnen() {
    const { ton, satt, hell } = hsv;
    muster.style.backgroundColor = wert;
    regler.value = String(Math.round(ton));
    regler.setAttribute("aria-valuetext", regler.value + " Grad");
    feld.style.backgroundColor = alsHex(ton, 1, 1);
    feld.setAttribute(
      "aria-label",
      titel +
        ", Sättigung " +
        Math.round(satt * 100) +
        " %, Helligkeit " +
        Math.round(hell * 100) +
        " %. " +
        feld.title,
    );
    punkt.style.left = satt * 100 + "%";
    punkt.style.top = (1 - hell) * 100 + "%";
    hex.removeAttribute("aria-invalid");
  }
  function setzen(neu: string) {
    const farbe = ausHex(neu);
    if (farbe.satt === 0) farbe.ton = hsv.ton;
    hsv = farbe;
    wert = neu;
    hex.value = wert;
    zeichnen();
  }
  // Beim Ziehen nicht aus dem gerundeten Hex-Wert zurückrechnen.
  function auswahl() {
    const neu = alsHex(hsv.ton, hsv.satt, hsv.hell);
    const anders = neu !== wert;
    hex.value = wert = neu;
    zeichnen();
    if (anders) aendern(neu);
  }
  regler.oninput = () => {
    hsv.ton = regler.valueAsNumber;
    auswahl();
  };
  hex.oninput = () => {
    if (!/^#?[\da-f]{6}$/i.test(hex.value)) {
      hex.setAttribute("aria-invalid", "true");
      return;
    }
    const neu = "#" + hex.value.replace("#", "").toLowerCase();
    setzen(neu);
    aendern(neu);
  };
  hex.onblur = () => {
    hex.value = wert;
    hex.removeAttribute("aria-invalid");
  };
  hex.onkeydown = (e) => {
    if (e.key === "Enter") hex.blur();
  };
  const grenze = (x: number) => Math.max(0, Math.min(1, x));
  function waehlen(e: PointerEvent) {
    const r = feld.getBoundingClientRect();
    hsv.satt = grenze((e.clientX - r.left) / r.width);
    hsv.hell = grenze(1 - (e.clientY - r.top) / r.height);
    auswahl();
  }
  feld.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    feld.setPointerCapture(e.pointerId);
    waehlen(e);
  });
  feld.addEventListener("pointermove", (e) => {
    if (feld.hasPointerCapture(e.pointerId)) waehlen(e);
  });
  feld.onkeydown = (e) => {
    const schritt = e.shiftKey ? 0.1 : 0.01;
    switch (e.key) {
      case "ArrowUp":
        hsv.hell = grenze(hsv.hell + schritt);
        break;
      case "ArrowDown":
        hsv.hell = grenze(hsv.hell - schritt);
        break;
      case "ArrowLeft":
        hsv.satt = grenze(hsv.satt - schritt);
        break;
      case "ArrowRight":
        hsv.satt = grenze(hsv.satt + schritt);
        break;
      default:
        return;
    }
    e.preventDefault();
    auswahl();
  };
  return {
    gruppe,
    abgleichen(neu: string) {
      if (neu !== wert) setzen(neu);
    },
  };
}
