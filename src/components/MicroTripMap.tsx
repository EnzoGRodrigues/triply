"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { divIcon, latLngBounds, type DivIcon, type Map as LeafletMap } from "leaflet";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip } from "react-leaflet";
import { cn } from "@/lib/cn";

export interface MicroTripMapStop {
  key: string;
  name: string;
  latitude: number;
  longitude: number;
}

interface MicroTripMapProps {
  /** Centro da cidade — usado quando ainda não há paradas. */
  center: { latitude: number; longitude: number };
  /** Paradas na ordem de visita. */
  stops: MicroTripMapStop[];
  className?: string;
}

/** Cor primária do design system (`--color-primary`). Atributos SVG do Leaflet não aceitam `var()`. */
const PRIMARY = "#3300ff";
const CITY_ZOOM = 13;
const SINGLE_STOP_ZOOM = 15;

const iconCache = new Map<number, DivIcon>();

/** Marcador numerado em HTML/CSS (sem os PNGs do Leaflet, que quebram em bundlers). */
function numberedIcon(n: number): DivIcon {
  let icon = iconCache.get(n);
  if (!icon) {
    icon = divIcon({
      className: "",
      html: `<span class="grid size-8 place-items-center rounded-full border-2 border-white bg-primary font-display text-sm font-medium text-white shadow-md">${n}</span>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      tooltipAnchor: [0, -16],
    });
    iconCache.set(n, icon);
  }
  return icon;
}

/**
 * Mapa do roteiro (Leaflet + tiles do OpenStreetMap): marcadores numerados e linha ligando as
 * paradas na ordem. Centraliza na cidade sem paradas e se ajusta aos marcadores quando há.
 * Componente só de cliente: carregue com `next/dynamic` e `ssr: false`.
 */
export function MicroTripMap({ center, stops, className }: MicroTripMapProps) {
  const [map, setMap] = useState<LeafletMap | null>(null);
  // Com Cache Components o Next esconde a página (Activity) em vez de desmontá-la. Ao esconder, o
  // react-leaflet destrói o mapa; ao reaparecer, marcadores e linha tentariam entrar no mapa já
  // destruído ("Map container is being reused by another instance") e a página cairia. Por isso,
  // ao esconder, a `key` do mapa muda: ao voltar, o React monta um mapa novo num elemento novo.
  const [generation, setGeneration] = useState(0);
  useLayoutEffect(() => () => setGeneration((g) => g + 1), []);

  const positions = useMemo(
    () => stops.map((s) => [s.latitude, s.longitude] as [number, number]),
    [stops],
  );
  // Só reajusta o enquadramento quando as coordenadas mudam (não ao editar a duração, por exemplo).
  const signature = positions.map((p) => p.join(",")).join("|");

  useEffect(() => {
    if (!map) return;
    // Mapa recém-criado (inclusive ao voltar para a página): confere o tamanho real do contêiner.
    map.invalidateSize();
    const points = signature
      ? signature.split("|").map((p) => p.split(",").map(Number) as [number, number])
      : [];
    if (points.length === 0) {
      map.setView([center.latitude, center.longitude], CITY_ZOOM);
    } else if (points.length === 1) {
      map.setView(points[0], SINGLE_STOP_ZOOM);
    } else {
      map.fitBounds(latLngBounds(points), { padding: [36, 36], maxZoom: 16 });
    }
  }, [map, signature, center.latitude, center.longitude]);

  return (
    // `isolate` contém os z-index do Leaflet (até 1000) abaixo da navbar e dos menus.
    <div className={cn("isolate overflow-hidden rounded-card bg-field shadow-card", className)}>
      <MapContainer
        key={generation}
        ref={setMap}
        center={[center.latitude, center.longitude]}
        zoom={CITY_ZOOM}
        scrollWheelZoom={false}
        className="size-full"
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          maxZoom={19}
        />
        {positions.length > 1 ? (
          <Polyline
            positions={positions}
            pathOptions={{ color: PRIMARY, weight: 4, opacity: 0.75, dashArray: "6 8" }}
          />
        ) : null}
        {stops.map((stop, index) => (
          <Marker
            key={stop.key}
            position={[stop.latitude, stop.longitude]}
            icon={numberedIcon(index + 1)}
            title={`${index + 1}. ${stop.name}`}
            zIndexOffset={stops.length - index}
          >
            <Tooltip direction="top">
              {index + 1}. {stop.name}
            </Tooltip>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
