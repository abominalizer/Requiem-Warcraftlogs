import { classColor, fmtNum } from "@/lib/format";
import type { GuildFight, GuildHome, RaidSpell } from "@/lib/types";
import { SpellPicker } from "./SpellPicker";
import { fetchRaidSpells, fetchSpellHits, type SpellHits } from "@/lib/wcl";

/**
 * "Hits by spell, all pulls": pick one of the boss's spells and count how many times each player was hit by it
 * over every pull of the boss, with a column per raid night (hits per pull) to see who improves.
 */
export async function SpellHitsSection({
  home,
  encounterId,
  difficulty,
  selected,
  nights,
}: {
  home: GuildHome;
  encounterId: number;
  difficulty: number;
  selected: string | undefined;
  nights: { report: GuildHome["zoneReports"][number]; pulls: GuildFight[] }[];
}) {
  let spells: RaidSpell[] = [];
  let hits: SpellHits | null = null;
  let error: string | null = null;
  try {
    spells =
      (await fetchRaidSpells(home)).find((b) => b.encounterId === encounterId)
        ?.spells ?? [];
    const spell = spells.find((s) => s.name === selected);
    if (spell)
      hits = await fetchSpellHits(
        spell.ids,
        nights.map((n) => ({ report: n.report, fights: n.pulls })),
      );
  } catch (e) {
    error = (e as Error).message;
  }
  const totalPulls = nights.reduce((s, n) => s + n.pulls.length, 0);
  const rate = (h: number, pulls: number) => (pulls ? h / pulls : 0);
  const maxRate = hits
    ? Math.max(
        0.001,
        ...hits.players.flatMap((p) =>
          hits!.nights.map((n) => rate(p.perNight[n.code] ?? 0, n.pulls)),
        ),
      )
    : 1;
  // pulls of the nights a player was there (hit at least once that night)
  const attended = (p: SpellHits["players"][number]) =>
    hits
      ? hits.nights
          .filter((n) => p.perNight[n.code] != null)
          .reduce((s, n) => s + n.pulls, 0)
      : 0;
  const shortDate = (t: number) =>
    new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

  return (
    <section className="panel p-4">
      <h2 className="h2">Hits by spell · all {totalPulls} pulls</h2>
      <form className="mb-4 flex flex-wrap items-center gap-2">
        <input type="hidden" name="difficulty" value={difficulty} />
        <SpellPicker
          name="spell"
          defaultValue={selected}
          options={spells.map((s) => ({
            name: s.name,
            icon: s.icon,
            id: s.ids[0] ?? 0,
          }))}
        />
        <button className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black hover:brightness-110">
          Count hits across all pulls
        </button>
        <span className="text-xs text-muted">
          Counts the initial hits on each player (DoT ticks ignored), over
          every raid night.
        </span>
      </form>

      {hits?.counts === "ticks" && hits.players.length > 0 && (
        <p className="mb-2 text-xs text-warn">
          {selected} never hits directly (it only ticks), so its ticks are counted.
        </p>
      )}
      {error && <p className="text-sm text-bad">{error}</p>}
      {selected && !hits && !error && (
        <p className="text-sm text-muted">Unknown spell for this boss.</p>
      )}
      {hits && hits.players.length === 0 && (
        <p className="text-sm text-muted">Nobody was hit by {selected}.</p>
      )}
      {hits && hits.players.length > 0 && (
        <>
          <div className="scroll-x overflow-x-auto pb-1">
            <table className="data w-max min-w-full">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 bg-panel">Player</th>
                  <th className="num">Hits</th>
                  <th className="num">Per pull</th>
                  <th className="num">Damage</th>
                  {hits.nights.map((n) => (
                    <th
                      key={n.code}
                      className="num whitespace-nowrap"
                      title={`${n.pulls} pulls that night — hits per pull`}
                    >
                      {shortDate(n.date)}
                      <div className="text-[10px] font-normal normal-case">
                        {n.pulls} pulls
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {hits.players.map((p) => (
                  <tr key={p.name}>
                    <td
                      className="sticky left-0 z-10 whitespace-nowrap bg-panel font-medium"
                      style={{ color: classColor(p.className) }}
                    >
                      {p.name}
                    </td>
                    <td className="num font-semibold">{p.hits}</td>
                    <td
                      className="num"
                      title={`over the ${attended(p)} pulls of the nights they raided`}
                    >
                      {rate(p.hits, attended(p)).toFixed(1)}
                    </td>
                    <td className="num text-muted">{fmtNum(p.damage)}</td>
                    {hits.nights.map((n) => {
                      const h = p.perNight[n.code];
                      const r = rate(h ?? 0, n.pulls);
                      const a = h ? 0.12 + 0.6 * (r / maxRate) : 0;
                      return (
                        <td
                          key={n.code}
                          className="num"
                          style={{
                            background: a
                              ? `rgba(242,84,91,${a.toFixed(2)})`
                              : undefined,
                          }}
                          title={
                            h
                              ? `${h} hits in ${n.pulls} pulls`
                              : "not hit (or not in the raid)"
                          }
                        >
                          {h ? (
                            r.toFixed(1)
                          ) : (
                            <span className="text-muted/40">·</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td className="sticky left-0 z-10 bg-panel">Raid</td>
                  <td className="num">
                    {hits.players.reduce((s, p) => s + p.hits, 0)}
                  </td>
                  <td className="num">
                    {rate(
                      hits.players.reduce((s, p) => s + p.hits, 0),
                      hits.totalPulls,
                    ).toFixed(1)}
                  </td>
                  <td className="num">
                    {fmtNum(hits.players.reduce((s, p) => s + p.damage, 0))}
                  </td>
                  {hits.nights.map((n) => (
                    <td key={n.code} className="num">
                      {rate(
                        hits!.players.reduce(
                          (s, p) => s + (p.perNight[n.code] ?? 0),
                          0,
                        ),
                        n.pulls,
                      ).toFixed(1)}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-muted">
            Per pull counts only the nights each player raided. Night columns
            show hits per pull that night (darker = more), newest first; · = not
            in the raid that night (or never hit). Scroll sideways for older
            nights.
          </p>
        </>
      )}
    </section>
  );
}
