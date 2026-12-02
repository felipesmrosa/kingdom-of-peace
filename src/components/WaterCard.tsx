"use client";

import Link from "next/link";
import { todayKey } from "@/lib/dates";
import { useStore, waterGoalFor, waterMlOn } from "@/lib/store";
import { IconChevronRight } from "./icons";
import { WaterRing } from "./WaterRing";

export const WATER_QUICK = [200, 300, 500];

/** Cartão de água da tela Hoje: toca e já anota. */
export function WaterCard() {
  const water = useStore((s) => s.water);
  const addWater = useStore((s) => s.addWater);
  const today = todayKey();
  const ml = waterMlOn(water, today);
  const goal = waterGoalFor(water, today);
  const left = Math.max(0, goal - ml);

  return (
    <section aria-label="Água" className="rounded-3xl bg-surface p-5">
      <div className="flex items-center gap-4">
        <WaterRing ml={ml} goal={goal} size={104} />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold">Água</h2>
          <p className="text-sm text-muted">
            {ml >= goal ? "Meta batida. Bom demais." : `Faltam ${left >= 1000 ? `${(left / 1000).toFixed(1).replace(".", ",")} L` : `${left} ml`}`}
          </p>
          <Link href="/agua" className="mt-1 inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-royal">
            Meta e lembretes
            <IconChevronRight width={16} height={16} />
          </Link>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {WATER_QUICK.map((v) => (
          <button
            key={v}
            onClick={() => addWater(today, v)}
            aria-label={`Beber ${v} ml`}
            className="min-h-12 rounded-2xl bg-sky/15 text-base font-bold active:scale-[0.97]"
          >
            +{v} <span className="text-xs font-semibold text-muted">ml</span>
          </button>
        ))}
      </div>
    </section>
  );
}
