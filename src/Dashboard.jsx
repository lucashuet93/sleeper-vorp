import { useMemo, useState } from 'react'
import { calculateVorp } from './vorp.js'
import { calculateVors } from './vors.js'
import { calculateSummaryInsights, getLeagueTeams } from './summaryInsights.js'

const POSITIONS = ['QB', 'RB', 'WR', 'TE', 'K']
const POSITION_COLORS = {
  QB: 'border-cyan-400/40 bg-cyan-400/10 text-cyan-300',
  RB: 'border-green-400/40 bg-green-400/10 text-green-300',
  WR: 'border-blue-400/40 bg-blue-400/10 text-blue-300',
  TE: 'border-violet-400/40 bg-violet-400/10 text-violet-300',
  K: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
}
const METRICS = [['vorp', 'VORP'], ['vors', 'VORS']]
const PLAYER_METRICS = [...METRICS, ['vorpPerGame', 'VORP/G'], ['vorsPerGame', 'VORS/G']]
const VALUE_COLUMNS = [
  ['fantasyPoints', 'Fantasy points'],
  ['fantasyPointsPerGame', 'Fantasy points/G'],
  ...PLAYER_METRICS,
]

function RankedTable({ entries, metric, label, title }) {
  return (
    <div className="min-w-0 overflow-x-auto rounded-lg border border-edge bg-surface">
      <table aria-label={title} className="w-full text-left text-sm">
        <caption className="border-b border-edge px-4 py-3 text-left font-semibold text-slate-100">{label}</caption>
        <thead className="bg-surface-raised text-xs uppercase tracking-wide text-slate-300">
          <tr><th scope="col" className="px-4 py-2">Rank</th><th scope="col" className="px-4 py-2">Name</th><th scope="col" className="px-4 py-2 text-right">{label}</th></tr>
        </thead>
        <tbody className="divide-y divide-edge">
          {entries.map((entry, index) => (
            <tr key={entry.id} className="even:bg-surface-raised/40 hover:bg-surface-hover">
              <td className="px-4 py-2 text-slate-300">{index + 1}</td>
              <th scope="row" className="px-4 py-2 font-medium">{entry.name}</th>
              <td className="px-4 py-2 text-right tabular-nums text-neon-lime">{entry[metric].toFixed(2)}</td>
            </tr>
          ))}
          {entries.length === 0 && <tr><td colSpan="3" className="px-4 py-3 text-slate-300">No {label} values available.</td></tr>}
        </tbody>
      </table>
    </div>
  )
}

function formatMetric(value) {
  return Number.isFinite(value) ? value.toFixed(2) : '—'
}

function PositionalInsights({ insights }) {
  return (
    <section aria-label="Positional Insights" className="space-y-4">
      <h3 className="text-xl font-bold tracking-tight">Positional Insights</h3>
      <div className="min-w-0 overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table aria-label="Top 25 Overall (VORP/G)" className="w-full min-w-[46rem] text-left text-sm">
          <caption className="border-b border-slate-200 px-4 py-3 text-left font-semibold text-slate-900">
            Top 25 Overall (VORP/G)
          </caption>
          <thead className="bg-slate-100 text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th scope="col" className="px-4 py-2">Rank</th>
              <th scope="col" className="px-4 py-2">Player</th>
              <th scope="col" className="px-4 py-2">Position</th>
              <th scope="col" className="px-4 py-2">NFL team</th>
              <th scope="col" className="px-4 py-2">Sleeper team</th>
              <th scope="col" className="px-4 py-2 text-right">VORP/G</th>
              <th scope="col" className="px-4 py-2 text-right">VORS/G</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {insights.top25Overall.map((player, index) => (
              <tr key={player.id} className="even:bg-slate-50">
                <td className="px-4 py-2 text-slate-600">{index + 1}</td>
                <th scope="row" className="px-4 py-2 font-medium">{player.name}</th>
                <td className="px-4 py-2">{player.position}</td>
                <td className="px-4 py-2">{player.nflTeam ?? 'N/A'}</td>
                <td className="px-4 py-2">{player.leagueTeam?.name ?? 'Free Agent / Waivers'}</td>
                <td className="px-4 py-2 text-right tabular-nums">{formatMetric(player.vorpPerGame)}</td>
                <td className="px-4 py-2 text-right tabular-nums">{formatMetric(player.vorsPerGame)}</td>
              </tr>
            ))}
            {insights.top25Overall.length === 0 && (
              <tr><td colSpan="7" className="px-4 py-3 text-slate-600">No VORP/G values available.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {POSITIONS.map((item) => {
          const profile = insights.tierProfiles[item]
          return (
            <article key={item} aria-label={`${item} tier profile`} className="rounded-lg border border-slate-200 bg-white p-4">
              <h4 className="font-bold text-slate-900">{item} tier profile</h4>
              <p className="mt-1 text-sm font-semibold text-blue-800">{profile.label}</p>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between gap-2"><dt>Top 10 avg VORP/G</dt><dd className="tabular-nums">{formatMetric(profile.averageVorpPerGame)}</dd></div>
                <div className="flex justify-between gap-2"><dt>Top 10 avg VORS/G</dt><dd className="tabular-nums">{formatMetric(profile.averageVorsPerGame)}</dd></div>
                <div className="flex justify-between gap-2"><dt>#1 to #10 VORP/G</dt><dd className="tabular-nums">{formatMetric(profile.vorpDropoff)}</dd></div>
                <div className="flex justify-between gap-2"><dt>#1 to #10 VORS/G</dt><dd className="tabular-nums">{formatMetric(profile.vorsDropoff)}</dd></div>
              </dl>
            </article>
          )
        })}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {POSITIONS.map((item) => {
          const edge = insights.positionalEdges[item]
          return (
            <article key={item} aria-label={`${item} team positional edge`} className="rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm">
              <h4 className="font-bold text-blue-950">{item} Edge</h4>
              {edge
                ? <p className="mt-1">{edge.team.name} (+{edge.value.toFixed(2)} VORP/G vs league avg)</p>
                : <p className="mt-1 text-slate-600">No starter VORP/G data available.</p>}
            </article>
          )
        })}
      </div>
    </section>
  )
}

function Dashboard({ leagueData, onRefresh, loading, lastUpdated }) {
  const [position, setPosition] = useState('All')
  const [team, setTeam] = useState('All')
  const [method, setMethod] = useState('rank-based')
  const [sort, setSort] = useState({ field: 'vorp', direction: 'desc' })
  const teams = useMemo(
    () => getLeagueTeams(leagueData.rosters, leagueData.users),
    [leagueData.rosters, leagueData.users],
  )

  const players = useMemo(() => {
    const directory = leagueData.players ?? {}
    const rosterSettings = leagueData.rosterSettings
    const scoringSettings = leagueData.scoringSettings
    const totalRosters = leagueData.league?.total_rosters
    const canCalculate = Array.isArray(rosterSettings) && rosterSettings.length > 0 &&
      scoringSettings && typeof scoringSettings === 'object' &&
      Object.keys(scoringSettings).length > 0 &&
      Number.isInteger(totalRosters) && totalRosters > 0
    const withPerformance = Object.fromEntries(
      Object.entries(directory).filter(([, player]) => {
        const stats = player?.stats ?? player?.projections
        return stats && typeof stats === 'object' &&
          Object.entries(stats).some(([stat, value]) => stat !== 'gp' && Number.isFinite(value))
      }),
    )
    const vorp = canCalculate ? calculateVorp({
      players: withPerformance,
      scoringSettings,
      rosterSettings,
      totalRosters,
      replacementMethod: method,
    }) : {}
    const values = canCalculate
      ? calculateVors(vorp, rosterSettings, totalRosters, 'fantasyPoints').players
      : {}

    return Object.entries(directory)
      .filter(([, player]) => typeof player?.position === 'string' &&
        POSITIONS.includes(player.position.toUpperCase()))
      .map(([id, player]) => ({
        id,
        name: player.full_name || [player.first_name, player.last_name].filter(Boolean).join(' ') || id,
        position: player.position.toUpperCase(),
        nflTeam: player.team || 'N/A',
        fantasyPoints: values[id]?.fantasyPoints ?? null,
        fantasyPointsPerGame: values[id]?.fantasyPointsPerGame ?? null,
        vorp: values[id]?.vorp ?? null,
        vors: values[id]?.vors ?? null,
        vorpPerGame: values[id]?.vorpPerGame ?? null,
        vorsPerGame: values[id]?.vorsPerGame ?? null,
        teamId: player.roster?.rosterId ?? player.roster?.ownerId ?? null,
        leagueTeam: teams.find((entry) => player.roster?.rosterId != null
          ? String(entry.rosterId) === String(player.roster.rosterId)
          : player.roster?.ownerId != null && String(entry.ownerId) === String(player.roster.ownerId)),
      }))
  }, [leagueData, method, teams])
  const insights = useMemo(
    () => calculateSummaryInsights(players, leagueData.rosters, leagueData.users, leagueData.rosterSettings),
    [players, leagueData.rosters, leagueData.users, leagueData.rosterSettings],
  )

  const visiblePlayers = players
    .filter((player) => position === 'All' || player.position === position)
    .filter((player) => team === 'All' ||
      (team === 'free-agent' ? player.teamId == null : player.leagueTeam?.id === team))
    .sort((left, right) => {
      const a = left[sort.field]
      const b = right[sort.field]
      if (a == null) return b == null ? 0 : 1
      if (b == null) return -1
      return sort.direction === 'desc' ? b - a : a - b
    })

  function changeSort(field) {
    setSort((current) => ({
      field,
      direction: current.field === field && current.direction === 'desc' ? 'asc' : 'desc',
    }))
  }

  return (
    <section aria-label="VORP and VORS dashboard" className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-edge bg-surface p-5 shadow-sm sm:flex-row sm:items-end sm:justify-between">
      <div>
      <h2 className="text-2xl font-bold tracking-tight">Player dashboard</h2>
      {lastUpdated && <p className="mt-1 text-sm text-slate-300">Last updated: <time dateTime={lastUpdated.toISOString()}>{lastUpdated.toLocaleString()}</time></p>}
      {loading && onRefresh && <p role="status" className="mt-1 text-sm text-slate-300">Refreshing league data…</p>}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div>
      <label htmlFor="replacement-method" className="mb-1 block text-sm font-semibold text-slate-300">Replacement-level method</label>
      <select id="replacement-method" value={method} onChange={(event) => setMethod(event.target.value)} className="w-full rounded-lg border border-edge bg-surface px-3 py-2 text-sm text-slate-100 shadow-sm focus:outline-2 focus:outline-offset-2 focus:outline-neon-cyan">
        <option value="rank-based">Rank-based</option>
        <option value="free-agent">Free agent</option>
      </select>
      </div>
      {onRefresh && (
        <button type="button" onClick={onRefresh} disabled={loading} className="rounded-lg bg-neon-cyan px-4 py-2 text-sm font-semibold text-midnight shadow-sm hover:bg-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-cyan disabled:cursor-not-allowed disabled:opacity-50">Refresh</button>
      )}
      </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div>
          <label htmlFor="position-filter" className="mb-1 block text-sm font-semibold text-slate-300">Position</label>
          <select id="position-filter" value={position} onChange={(event) => setPosition(event.target.value)} className="w-full rounded-lg border border-edge bg-surface px-3 py-2 text-sm text-slate-100 shadow-sm focus:outline-2 focus:outline-offset-2 focus:outline-neon-cyan">
            {['All', ...POSITIONS].map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="team-filter" className="mb-1 block text-sm font-semibold text-slate-300">League team</label>
          <select id="team-filter" value={team} onChange={(event) => setTeam(event.target.value)} className="w-full rounded-lg border border-edge bg-surface px-3 py-2 text-sm text-slate-100 shadow-sm focus:outline-2 focus:outline-offset-2 focus:outline-neon-cyan">
            <option value="All">All teams</option>
            {teams.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
            <option value="free-agent">Free Agents/Waivers</option>
          </select>
        </div>
      </div>

      {players.some((player) => player.fantasyPoints == null) && (
        <p className="rounded-lg border border-amber-400/40 bg-amber-400/10 p-4 text-sm text-amber-200">Fantasy points, VORP, and VORS are unavailable without player performance data and league settings.</p>
      )}
      <div className="overflow-x-auto rounded-xl border border-edge bg-surface shadow-sm" tabIndex="0" role="region" aria-label="Scrollable player values">
      <table aria-label="Player values" className="w-full min-w-max text-left text-sm">
        <thead className="bg-surface-raised text-xs uppercase tracking-wide text-slate-300">
          <tr>
            <th scope="col" className="px-4 py-3">Player</th>
            <th scope="col" className="px-4 py-3">Position</th>
            <th scope="col" className="px-4 py-3">NFL team</th>
            <th scope="col" className="px-4 py-3">League team</th>
            {VALUE_COLUMNS.map(([field, label]) => (
              <th key={field} scope="col" aria-sort={sort.field === field ? (sort.direction === 'desc' ? 'descending' : 'ascending') : 'none'} className="px-4 py-3 text-right">
                <button type="button" onClick={() => changeSort(field)} className="rounded text-neon-cyan hover:text-cyan-100 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-cyan">
                  {label}{sort.field === field && <span aria-hidden="true"> {sort.direction === 'desc' ? '↓' : '↑'}</span>}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-edge">
          {visiblePlayers.map((player) => (
            <tr key={player.id} className="even:bg-surface-raised/40 hover:bg-surface-hover">
              <th scope="row" className="px-4 py-3 font-semibold">{player.name}</th>
              <td className="px-4 py-3"><span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${POSITION_COLORS[player.position]}`}>{player.position}</span></td>
              <td className="px-4 py-3 text-slate-300">{player.nflTeam}</td>
              <td className="px-4 py-3">
                <span className="inline-flex items-center gap-2">
                  {player.leagueTeam?.avatar && <img src={player.leagueTeam.avatar} alt="" className="h-6 w-6 rounded-full object-cover" loading="lazy" />}
                  {player.leagueTeam?.name ?? (player.teamId == null ? 'Free Agent / Waivers' : `Team ${player.teamId}`)}
                </span>
              </td>
              {VALUE_COLUMNS.map(([field]) => (
                <td key={field} className="px-4 py-3 text-right tabular-nums">{player[field] == null ? '—' : player[field].toFixed(2)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      {visiblePlayers.length === 0 && <p className="text-sm text-slate-300">No players found for these filters.</p>}

      <section aria-label="Summary insights" className="space-y-6">
        <h3 className="text-xl font-bold tracking-tight">Top players overall</h3>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {PLAYER_METRICS.map(([metric, label]) => (
          <RankedTable key={metric} title={`Top players overall by ${label}`} entries={insights.topPlayers[metric]} metric={metric} label={label} />
        ))}
        </div>
        <h3 className="text-xl font-bold tracking-tight">Top players by position</h3>
        {POSITIONS.map((item) => (
          <section key={item} aria-label={`Top ${item} players`} className="space-y-3">
            <h4 className="text-base font-bold text-neon-magenta">{item}</h4>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {PLAYER_METRICS.map(([metric, label]) => (
              <RankedTable key={metric} title={`Top ${item} players by ${label}`} entries={insights.positionPlayers[item][metric]} metric={metric} label={label} />
            ))}
            </div>
          </section>
        ))}
        <h3 className="text-xl font-bold tracking-tight">Top teams</h3>
        <div className="grid gap-4 md:grid-cols-2">
        {METRICS.map(([metric, label]) => (
          <RankedTable key={metric} title={`Top teams by ${label}`} entries={insights.topTeams[metric]} metric={metric} label={label} />
        ))}
        </div>
        <h3 className="text-xl font-bold tracking-tight">Largest positional advantage</h3>
        <div className="grid gap-4 md:grid-cols-2">
        {METRICS.map(([metric, label]) => {
          const advantage = insights.positionalAdvantages[metric]
          return (
            <p key={metric} aria-label={`Largest positional advantage by ${label}`} className="rounded-lg border border-edge bg-surface-raised p-4 text-sm font-medium text-slate-100">
              {label}: {advantage
                ? `${advantage.team.name} at ${advantage.position} (${advantage.value.toFixed(2)} above league average)`
                : 'No team data available.'}
            </p>
          )
        })}
        </div>
      </section>
      <PositionalInsights insights={insights} />
    </section>
  )
}

export default Dashboard
