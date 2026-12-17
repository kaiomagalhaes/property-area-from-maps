import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { imageMeasurement, selfIntersects } from "./geometry.js";
import "./style.css";

const ADDRESS =
  "Rua C-61, Quadra 133, Lote 10, Setor Sudoeste, Goiânia - GO, 74305-400";
const MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ADDRESS)}`;
// Google resolves the street, but not the individual quadra/lote. Keep its
// verified street coordinates instead of geocoding the ambiguous full address.
const START_LOCATION = { lat: -16.6935728, lng: -49.3011393 };
const START_ZOOM = 19;
const fmt = (n) =>
  new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(n);
let mapsPromise;
function loadMaps(key) {
  if (window.google?.maps?.geometry) return Promise.resolve(window.google.maps);
  if (mapsPromise) return mapsPromise;
  mapsPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const timer = setTimeout(() => {
      reject(
        new Error(
          "O Google Maps não respondeu. Verifique a conexão e recarregue para tentar novamente.",
        ),
      );
    }, 20000);
    window.kitnetMapsReady = () => {
      clearTimeout(timer);
      resolve(window.google.maps);
    };
    window.gm_authFailure = () => {
      clearTimeout(timer);
      reject(
        new Error(
          "Chave recusada. Confira a Maps JavaScript API, o faturamento e a permissão para este endereço local.",
        ),
      );
    };
    script.src = `https://maps.googleapis.com/maps/api/js?${new URLSearchParams({ key, callback: "kitnetMapsReady", libraries: "geometry", loading: "async", v: "weekly", language: "pt-BR", region: "BR" })}`;
    script.async = true;
    script.onerror = () => {
      clearTimeout(timer);
      reject(
        new Error(
          "Não foi possível carregar o Google Maps. Verifique sua conexão.",
        ),
      );
    };
    document.head.appendChild(script);
  });
  return mapsPromise;
}
function GoogleMap({ apiKey, onChange, reset, undo, closed, onClose }) {
  const element = useRef(null),
    map = useRef(null),
    polygon = useRef(null),
    closedRef = useRef(closed),
    closeFn = useRef(onClose),
    changeFn = useRef(onChange);
  const [error, setError] = useState(""),
    [status, setStatus] = useState("Carregando Google Maps…");
  closedRef.current = closed;
  closeFn.current = onClose;
  changeFn.current = onChange;
  useEffect(() => {
    let disposed = false,
      listeners = [];
    loadMaps(apiKey)
      .then(async (maps) => {
        await Promise.all([
          maps.importLibrary("maps"),
          maps.importLibrary("geometry"),
        ]);
        if (disposed) return;
        window.gm_authFailure = () => {
          if (!disposed)
            setError(
              "O Google recusou a chave. Confira a API, o faturamento e a permissão para este endereço local. Recarregue depois de corrigir.",
            );
        };
        const m = new maps.Map(element.current, {
          center: START_LOCATION,
          zoom: START_ZOOM,
          mapTypeId: "hybrid",
          tilt: 0,
          disableDoubleClickZoom: true,
          streetViewControl: false,
          fullscreenControl: true,
          scaleControl: true,
          rotateControl: false,
        });
        map.current = m;
        const p = new maps.Polygon({
          map: m,
          editable: true,
          strokeColor: "#baf06a",
          strokeWeight: 3,
          fillColor: "#baf06a",
          fillOpacity: 0.22,
          geodesic: true,
        });
        p.setPath(new maps.MVCArray());
        polygon.current = p;
        const publish = () => {
          const path = p.getPath(),
            points = path
              .getArray()
              .map((v) => ({ lat: v.lat(), lng: v.lng() }));
          changeFn.current({
            points,
            area: maps.geometry.spherical.computeArea(path),
            perimeter:
              points.length > 1
                ? maps.geometry.spherical.computeLength([
                    ...path.getArray(),
                    path.getAt(0),
                  ])
                : 0,
            calibrated: true,
            invalid: selfIntersects(points.map((v) => [v.lng, v.lat])),
          });
        };
        ["insert_at", "remove_at", "set_at"].forEach((name) =>
          listeners.push(p.getPath().addListener(name, publish)),
        );
        listeners.push(
          m.addListener("click", (e) => {
            if (!closedRef.current && e.latLng) p.getPath().push(e.latLng);
          }),
        );
        listeners.push(
          p.addListener("click", (e) => {
            if (e.vertex === 0 && p.getPath().getLength() >= 3)
              closeFn.current();
            else if (!closedRef.current && e.latLng && e.vertex == null)
              p.getPath().push(e.latLng);
          }),
        );
        listeners.push(
          p.addListener("rightclick", (e) => {
            if (e.vertex != null) p.getPath().removeAt(e.vertex);
          }),
        );
        listeners.push(
          m.addListener("dblclick", () => {
            if (p.getPath().getLength() >= 3) closeFn.current();
          }),
        );
        setStatus(
          "Rua C-61, Setor Sudoeste. Posição aproximada: localize a quadra 133, lote 10 antes de desenhar.",
        );
      })
      .catch((e) => {
        console.error("Google Maps initialization failed", e);
        if (!disposed) setError(e.message);
      });
    return () => {
      disposed = true;
      listeners.forEach((l) => l.remove());
      polygon.current?.setMap(null);
    };
  }, [apiKey]);
  useEffect(() => {
    polygon.current?.getPath().clear();
  }, [reset]);
  useEffect(() => {
    const p = polygon.current?.getPath();
    if (p?.getLength()) p.pop();
  }, [undo]);
  return (
    <>
      <div
        ref={element}
        className="google-map"
        aria-label="Mapa de satélite para desenhar a área da kitnet"
      />
      <div className={`map-status ${error ? "error" : ""}`} role="status">
        <span>{error || status}</span>
        {!error && (
          <div className="map-location-actions">
            <button
              type="button"
              onClick={() => {
                map.current?.setCenter(START_LOCATION);
                map.current?.setZoom(15);
              }}
            >
              Ver bairro
            </button>
            <button
              type="button"
              onClick={() => {
                map.current?.setCenter(START_LOCATION);
                map.current?.setZoom(START_ZOOM);
              }}
            >
              Voltar ao endereço ↗
            </button>
          </div>
        )}
      </div>
    </>
  );
}
function App() {
  const [mode, setMode] = useState(
      import.meta.env.VITE_GOOGLE_MAPS_API_KEY ? "map" : "image",
    ),
    [key, setKey] = useState(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ""),
    [activeKey, setActiveKey] = useState(
      import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "",
    );
  const [image, setImage] = useState(null),
    [points, setPoints] = useState([]),
    [scale, setScale] = useState([]),
    [meters, setMeters] = useState("10"),
    [tool, setTool] = useState("scale"),
    [closed, setClosed] = useState(false),
    [drag, setDrag] = useState(null);
  const [mapResult, setMapResult] = useState({
      points: [],
      area: 0,
      perimeter: 0,
      calibrated: false,
    }),
    [reset, setReset] = useState(0),
    [undo, setUndo] = useState(0),
    [confirmed, setConfirmed] = useState(false),
    [message, setMessage] = useState("");
  const svg = useRef(null);
  const result =
    mode === "image"
      ? {
          ...imageMeasurement(points, scale, Number(meters.replace(",", "."))),
          points,
          invalid: selfIntersects(points),
        }
      : mapResult;
  const valid =
    closed &&
    result.points.length >= 3 &&
    result.calibrated &&
    !result.invalid &&
    result.area > 0;
  const signature = JSON.stringify({
    mode,
    points: result.points,
    area: result.area,
    closed,
  });
  useEffect(() => {
    setConfirmed(false);
    setMessage("");
  }, [signature]);
  useEffect(
    () => () => {
      if (image?.url) URL.revokeObjectURL(image.url);
    },
    [image],
  );
  function clear() {
    setClosed(false);
    setPoints([]);
    setReset((v) => v + 1);
    setMapResult({ points: [], area: 0, perimeter: 0, calibrated: false });
  }
  function switchMode(value) {
    setMode(value);
    clear();
  }
  async function upload(file) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setMessage("Selecione uma imagem JPG, PNG ou WEBP.");
      return;
    }
    const url = URL.createObjectURL(file),
      img = new Image();
    img.onload = () => {
      setImage({ url, width: img.width, height: img.height, name: file.name });
      setPoints([]);
      setScale([]);
      setClosed(false);
      setTool("scale");
      setMessage("");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setMessage("Não foi possível abrir essa imagem.");
    };
    img.src = url;
  }
  function position(e) {
    const p = svg.current.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const local = p.matrixTransform(svg.current.getScreenCTM().inverse());
    return [
      Math.max(0, Math.min(image.width, local.x)),
      Math.max(0, Math.min(image.height, local.y)),
    ];
  }
  function add(e) {
    if (!image || drag !== null) return;
    const p = position(e);
    if (tool === "scale") {
      setScale((old) => (old.length === 2 ? [p] : [...old, p]));
    } else if (!closed) setPoints((old) => [...old, p]);
  }
  function finish() {
    if (result.points.length >= 3) setClosed(true);
  }
  const text = valid
    ? `Área estimada da kitnet: ${fmt(result.area)} m². Medição aproximada ${mode === "image" ? "sobre imagem com escala calibrada" : "por polígono no Google Maps"}. Endereço: ${ADDRESS}.`
    : "";
  function exportResult() {
    const data = {
      address: ADDRESS,
      googleMapsUrl: MAPS_URL,
      areaM2: Number(result.area.toFixed(2)),
      perimeterM: Number(result.perimeter.toFixed(2)),
      estimated: true,
      method: mode === "image" ? "imagem_calibrada" : "google_maps_geodesico",
      points: result.points,
      scale:
        mode === "image"
          ? {
              points: scale,
              meters: Number(meters.replace(",", ".")),
              imageWidth: image.width,
              imageHeight: image.height,
            }
          : undefined,
      confirmedKitnetOnly: confirmed,
      createdAt: new Date().toISOString(),
    };
    localStorage.setItem("kitnet-area-result", JSON.stringify(data));
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "area-kitnet.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage(
      "Resultado exportado. Envie o arquivo ou cole a metragem nesta conversa.",
    );
  }
  return (
    <div className="app">
      <header>
        <a className="brand" href="/" aria-label="Metro início">
          <span className="brand-icon">⌗</span> metro
          <span className="brand-dot">.</span>
        </a>
        <span className="header-label">MEDIÇÃO DE IMÓVEIS</span>
        <span className="private">◉ Medição no navegador</span>
      </header>
      <main>
        <section className="intro">
          <div>
            <p className="eyebrow">SUA KITNET, NA MEDIDA</p>
            <h1>
              Um contorno.
              <br />
              <span>A área em metros quadrados.</span>
            </h1>
            <p className="lead">
              Marque os cantos do imóvel e transforme o desenho em uma
              estimativa de área.
            </p>
          </div>
          <div className="address">
            <span className="pin">↗</span>
            <div>
              <small>IMÓVEL SELECIONADO</small>
              <strong>Casa Sudoeste</strong>
              <p>
                Rua C-61 · Qd. 133 · Lt. 10
                <br />
                Setor Sudoeste, Goiânia – GO
                <br />
                CEP 74305-400
              </p>
              <a href={MAPS_URL} target="_blank" rel="noreferrer">
                Abrir no Google Maps ↗
              </a>
            </div>
          </div>
        </section>
        <div className="workspace">
          <section className="editor">
            <div className="editor-header">
              <div className="tabs" aria-label="Modo de medição">
                <button
                  className={mode === "image" ? "selected" : ""}
                  onClick={() => switchMode("image")}
                >
                  Captura do Maps <span>Sem chave</span>
                </button>
                <button
                  className={mode === "map" ? "selected" : ""}
                  onClick={() => switchMode("map")}
                >
                  Google Maps
                </button>
              </div>
              <span className="step-label">
                {closed ? "CONTORNO CONCLUÍDO" : "DESENHE A ÁREA"}
              </span>
            </div>
            {mode === "map" && !activeKey ? (
              <div className="setup">
                <span className="empty-icon">⌖</span>
                <h2>Conecte o Google Maps</h2>
                <p>
                  Use sua chave da Maps JavaScript API para desenhar diretamente
                  no mapa de satélite.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (key.trim()) setActiveKey(key.trim());
                  }}
                >
                  <label htmlFor="api-key">Chave da API</label>
                  <input
                    id="api-key"
                    type="password"
                    autoComplete="off"
                    value={key}
                    onChange={(e) => setKey(e.target.value)}
                    placeholder="Cole sua chave do Google Maps"
                    required
                  />
                  <button className="primary">Carregar mapa ↗</button>
                </form>
                <p className="subtle">
                  A chave fica apenas nesta sessão. Sem chave? Use a captura com
                  barra de escala.
                </p>
                <a
                  href="https://developers.google.com/maps/documentation/javascript/get-api-key"
                  target="_blank"
                  rel="noreferrer"
                >
                  Como configurar uma chave ↗
                </a>
              </div>
            ) : mode === "map" ? (
              <div className="map-shell">
                <GoogleMap
                  apiKey={activeKey}
                  onChange={setMapResult}
                  reset={reset}
                  undo={undo}
                  closed={closed}
                  onClose={finish}
                />
              </div>
            ) : !image ? (
              <label
                className="upload"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  upload(e.dataTransfer.files[0]);
                }}
              >
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => upload(e.target.files[0])}
                />
                <span className="empty-icon">▧</span>
                <h2>Traga uma captura do mapa</h2>
                <p>
                  Abra o Google Maps em vista de satélite, mantenha a vista de
                  cima e capture o imóvel com a barra de escala visível.
                </p>
                <span className="primary">
                  Selecionar imagem <span>↑</span>
                </span>
                <small>JPG, PNG ou WEBP · ou arraste a imagem aqui</small>
                <span className="upload-tip">
                  A escala é o que transforma os pixels em metros.
                </span>
              </label>
            ) : (
              <>
                <div className="image-toolbar">
                  <button
                    className={tool === "scale" ? "active" : ""}
                    onClick={() => setTool("scale")}
                  >
                    ① Marcar escala
                  </button>
                  <button
                    className={tool === "polygon" ? "active" : ""}
                    disabled={!result.calibrated}
                    onClick={() => setTool("polygon")}
                  >
                    ② Desenhar contorno
                  </button>
                  <label className="replace">
                    Trocar imagem
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => upload(e.target.files[0])}
                    />
                  </label>
                </div>
                <div className="image-canvas">
                  <svg
                    ref={svg}
                    viewBox={`0 0 ${image.width} ${image.height}`}
                    onClick={add}
                    onPointerMove={(e) => {
                      if (drag !== null) {
                        const p = position(e);
                        setPoints((old) =>
                          old.map((v, i) => (i === drag ? p : v)),
                        );
                      }
                    }}
                    onPointerUp={() => setDrag(null)}
                    onPointerCancel={() => setDrag(null)}
                    aria-label="Imagem do mapa: clique para marcar a escala ou os vértices"
                  >
                    <image
                      href={image.url}
                      width={image.width}
                      height={image.height}
                    />
                    {scale.length > 0 && (
                      <g className="scale-line">
                        <polyline
                          points={scale.map((p) => p.join(",")).join(" ")}
                          fill="none"
                        />
                        {scale.map((p, i) => (
                          <circle
                            key={i}
                            cx={p[0]}
                            cy={p[1]}
                            r={image.width / 180}
                          />
                        ))}
                      </g>
                    )}
                    {points.length > 0 && (
                      <g className="outline">
                        {closed ? (
                          <polygon
                            points={points.map((p) => p.join(",")).join(" ")}
                          />
                        ) : (
                          <polyline
                            points={points.map((p) => p.join(",")).join(" ")}
                            fill="none"
                          />
                        )}
                        {points.map((p, i) => (
                          <circle
                            key={i}
                            cx={p[0]}
                            cy={p[1]}
                            r={image.width / 150}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (i === 0 && points.length >= 3) finish();
                            }}
                            onPointerDown={(e) => {
                              if (closed) {
                                e.stopPropagation();
                                e.currentTarget.setPointerCapture(e.pointerId);
                                setDrag(i);
                              }
                            }}
                          />
                        ))}
                      </g>
                    )}
                  </svg>
                </div>
                <div className="canvas-caption">
                  <span className="green-dot" />
                  {tool === "scale"
                    ? `Clique nas duas pontas da barra de escala (${scale.length}/2).`
                    : closed
                      ? "Arraste os pontos para ajustar o contorno."
                      : "Clique nos cantos em ordem. Depois, conclua o contorno."}
                </div>
              </>
            )}
            <div className="editor-footer">
              <button
                onClick={() => {
                  if (mode === "image") {
                    if (tool === "scale") setScale((p) => p.slice(0, -1));
                    else setPoints((p) => p.slice(0, -1));
                  } else setUndo((v) => v + 1);
                  setClosed(false);
                }}
                disabled={
                  mode === "image"
                    ? tool === "scale"
                      ? scale.length === 0
                      : points.length === 0
                    : result.points.length === 0
                }
              >
                ↶ Desfazer
              </button>
              <button onClick={clear} disabled={result.points.length === 0}>
                Limpar contorno
              </button>
              <button
                className="primary finish"
                disabled={
                  result.points.length < 3 ||
                  closed ||
                  !result.calibrated ||
                  result.invalid
                }
                onClick={finish}
              >
                {closed ? "✓ Concluído" : "Concluir contorno →"}
              </button>
            </div>
          </section>
          <aside>
            <section className="result-card">
              <p className="eyebrow">ÁREA SELECIONADA</p>
              <div className="area" aria-live="polite">
                {valid ? fmt(result.area) : "—"}
                <span>m²</span>
              </div>
              <span className="estimate">
                {valid ? "Estimativa calculada" : "Aguardando seu contorno"}
              </span>
              <div className="result-row">
                <span>Perímetro</span>
                <strong>{valid ? `${fmt(result.perimeter)} m` : "—"}</strong>
              </div>
              <div className="result-row">
                <span>Vértices</span>
                <strong>
                  {result.points.length.toString().padStart(2, "0")}
                </strong>
              </div>
              {result.invalid && (
                <p className="validation" role="alert">
                  O contorno se cruza. Ajuste os pontos para delimitar uma única
                  área.
                </p>
              )}
              {mode === "image" && (
                <div className="calibration">
                  <label htmlFor="scale">Distância indicada na escala</label>
                  <div className="unit-input">
                    <input
                      id="scale"
                      inputMode="decimal"
                      value={meters}
                      onChange={(e) => setMeters(e.target.value)}
                      aria-describedby="scale-help"
                    />
                    <span>metros</span>
                  </div>
                  <small id="scale-help">
                    {result.calibrated
                      ? "✓ Escala calibrada. Agora marque os cantos."
                      : "Marque as duas extremidades da barra na imagem e informe a distância dela."}
                  </small>
                </div>
              )}
              <div className="confirm">
                <label>
                  <input
                    type="checkbox"
                    checked={confirmed}
                    disabled={!valid}
                    onChange={(e) => setConfirmed(e.target.checked)}
                  />
                  <span>
                    O contorno corresponde somente à kitnet que quero anunciar.
                  </span>
                </label>
                <button
                  className="primary"
                  disabled={!valid || !confirmed}
                  onClick={exportResult}
                >
                  Exportar área da kitnet ↗
                </button>
                <button
                  className="copy"
                  disabled={!valid || !confirmed}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(text);
                      setMessage(
                        "Metragem copiada. Cole nesta conversa para usarmos no anúncio.",
                      );
                    } catch {
                      setMessage(text);
                    }
                  }}
                >
                  Copiar metragem
                </button>
              </div>
            </section>
            <section className="instructions">
              <h3>Como medir</h3>
              <ol>
                <li>
                  <strong>Localize o imóvel</strong>
                  <span>Use vista de cima, sem inclinação.</span>
                </li>
                <li>
                  <strong>Defina a escala</strong>
                  <span>
                    {mode === "image"
                      ? "Marque a barra e informe os metros."
                      : "O mapa já fornece as coordenadas."}
                  </span>
                </li>
                <li>
                  <strong>Contorne só a kitnet</strong>
                  <span>Marque os cantos em sequência.</span>
                </li>
              </ol>
            </section>
            <p className="note">
              ⓘ A imagem mostra a projeção da cobertura. Paredes, pavimentos e
              áreas compartilhadas podem alterar a área interna real. O
              resultado é aproximado.
            </p>
          </aside>
        </div>
        {message && (
          <div className="message" role="status">
            {message}
            <button onClick={() => setMessage("")} aria-label="Fechar mensagem">
              ×
            </button>
          </div>
        )}
        <footer>
          metro. <span>Uma medida melhor começa com um contorno preciso.</span>
          <span>ÁREA EM m² · GOIÂNIA, GO</span>
        </footer>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
