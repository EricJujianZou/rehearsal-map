"use client";

// Champion square: the Data Dragon icon cropped with scale(1.1), over a two-letter monogram
// that shows when the icon is missing, fails to load, or SHOW_CHAMPION_ICONS is off.

import { useState, type CSSProperties } from "react";
import { SHOW_CHAMPION_ICONS, championName, monogram, type ChampionMap } from "@/lib/client/champions";

export type TileSize = 24 | 28 | 32;

interface Props {
  championId: string;
  champions?: ChampionMap | null;
  size?: TileSize;
  /** Give the tile its own accessible name. Leave off when the name is printed next to it. */
  labelled?: boolean;
  /** Extra words for the accessible name, for example the pick reason. */
  describe?: string;
}

export function ChampionTile({ championId, champions, size = 28, labelled = false, describe }: Props) {
  const champion = champions?.get(championId) ?? null;
  const name = champion?.name ?? championName(championId);
  const icon = SHOW_CHAMPION_ICONS ? (champion?.icon ?? null) : null;
  const [failed, setFailed] = useState<string | null>(null);
  const showImg = icon !== null && failed !== icon;
  const label = describe ? `${name}, ${describe}` : name;

  return (
    <span
      className={showImg ? "tile tile--icon" : "tile"}
      style={{ "--tile": `${size}px` } as CSSProperties}
      data-champion={championId}
      {...(labelled ? { role: "img", "aria-label": label, title: name } : { "aria-hidden": true })}
    >
      <span className="tile__mono" aria-hidden="true">
        {monogram(name)}
      </span>
      {showImg ? (
        // A plain img: 24 to 32px icons from /public need no next/image resizing.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="tile__img"
          src={icon}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(icon)}
        />
      ) : null}
    </span>
  );
}
