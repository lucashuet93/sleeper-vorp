const POSITIONS = ['QB', 'RB', 'WR', 'TE', 'K']
const METRICS = ['vorp', 'vors']
const PLAYER_METRICS = [...METRICS, 'vorpPerGame', 'vorsPerGame']
const TOP_COUNT = 3
const POSITIONAL_TOP_COUNT = 10
const TOP_PLAYER_COUNT = 25

function rank(entries, metric, count = TOP_COUNT) {
  return entries
    .filter((entry) => Number.isFinite(entry[metric]))
    .sort((left, right) => right[metric] - left[metric])
    .slice(0, count)
}

function sum(entries, metric) {
  const values = entries.map((entry) => entry[metric]).filter(Number.isFinite)
  return values.length ? values.reduce((total, value) => total + value, 0) : null
}

function getTierProfile(players, position) {
  const positionPlayers = players.filter((player) => player.position === position)
  const topVorp = rank(positionPlayers, 'vorpPerGame', POSITIONAL_TOP_COUNT)
  const topVors = rank(positionPlayers, 'vorsPerGame', POSITIONAL_TOP_COUNT)
  const vorpDropoff = topVorp.length === POSITIONAL_TOP_COUNT
    ? topVorp[0].vorpPerGame - topVorp.at(-1).vorpPerGame
    : null
  const vorsDropoff = topVors.length === POSITIONAL_TOP_COUNT
    ? topVors[0].vorsPerGame - topVors.at(-1).vorsPerGame
    : null
  const relativeDropoff = vorpDropoff == null
    ? null
    : vorpDropoff / Math.max(Math.abs(topVorp[0].vorpPerGame), 1)

  return {
    averageVorpPerGame: topVorp.length
      ? topVorp.reduce((total, player) => total + player.vorpPerGame, 0) / topVorp.length
      : null,
    averageVorsPerGame: topVors.length
      ? topVors.reduce((total, player) => total + player.vorsPerGame, 0) / topVors.length
      : null,
    vorpDropoff,
    vorsDropoff,
    label: relativeDropoff == null
      ? 'Insufficient data'
      : relativeDropoff >= 0.25 ? 'Top-heavy position' : 'Flat top tier',
  }
}

export function getLeagueTeams(rosters = [], users = []) {
  const usersById = new Map(
    users.filter((user) => user?.user_id != null)
      .map((user) => [String(user.user_id), user]),
  )

  return rosters.map((roster, index) => {
    const ownerId = roster.owner_id ?? null
    const owner = ownerId == null ? null : usersById.get(String(ownerId))
    const id = roster.roster_id ?? ownerId ?? index
    return {
      id: String(id),
      name: owner?.metadata?.team_name || owner?.display_name || owner?.username || (ownerId == null ? null : String(ownerId)) ||
        `Team ${roster.roster_id ?? index + 1}`,
      avatar: owner?.metadata?.avatar ||
        (owner?.avatar ? `https://sleepercdn.com/avatars/thumbs/${encodeURIComponent(owner.avatar)}` : null),
      ownerId,
      rosterId: roster.roster_id ?? null,
    }
  })
}

export function calculateSummaryInsights(players, rosters = [], users = [], rosterSettings = []) {
  const teamsByRosterId = new Map()
  const teamsByOwnerId = new Map()
  const teams = getLeagueTeams(rosters, users).map((team) => ({ ...team, members: [] }))

  teams.forEach((team) => {
    if (team.rosterId != null) teamsByRosterId.set(String(team.rosterId), team)
    if (team.ownerId != null) teamsByOwnerId.set(String(team.ownerId), team)
  })

  players.forEach((player) => {
    if (player.teamId == null) return
    const team = teamsByRosterId.get(String(player.teamId)) ??
      teamsByOwnerId.get(String(player.teamId))
    if (team) team.members.push(player)
  })

  const teamAggregates = teams.map((team) => {
    const positionalTotals = Object.fromEntries(
      POSITIONS.map((position) => [
        position,
        Object.fromEntries(
          METRICS.map((metric) => [
            metric,
            sum(team.members.filter((player) => player.position === position), metric),
          ]),
        ),
      ]),
    )
    return {
      id: team.id,
      name: team.name,
      vorp: sum(team.members, 'vorp'),
      vors: sum(team.members, 'vors'),
      positionalTotals,
    }
  })

  const starterSlotsByPosition = Object.fromEntries(
    POSITIONS.map((position) => [
      position,
      rosterSettings.filter((slot) => slot === position).length,
    ]),
  )
  const positionalEdges = Object.fromEntries(POSITIONS.map((position) => {
    const starterSlots = starterSlotsByPosition[position]
    if (starterSlots === 0) return [position, null]

    const totals = teamAggregates.map((team, index) => {
      const starters = rank(
        teams[index].members.filter((player) => player.position === position),
        'vorpPerGame',
        starterSlots,
      )
      return {
        team,
        value: sum(starters, 'vorpPerGame') ?? 0,
        measured: teams[index].members.some((player) =>
          player.position === position && Number.isFinite(player.vorpPerGame)),
      }
    })
    if (!totals.some(({ measured }) => measured)) return [position, null]

    const average = totals.length
      ? totals.reduce((total, entry) => total + entry.value, 0) / totals.length
      : null
    const leading = totals.reduce((best, entry) =>
      best == null || entry.value > best.value ? entry : best, null)
    return [position, leading
      ? {
          position,
          team: { id: leading.team.id, name: leading.team.name },
          value: leading.value - average,
          total: leading.value,
          leagueAverage: average,
        }
      : null]
  }))

  const positionalAdvantages = Object.fromEntries(
    METRICS.map((metric) => {
      let largest = null
      POSITIONS.forEach((position) => {
        const positionTotals = teamAggregates.map((team, index) => {
          const value = team.positionalTotals[position][metric]
          const empty = !teams[index].members.some((player) => player.position === position)
          return { team, value: empty ? 0 : value, measured: Number.isFinite(value) }
        })
        if (!positionTotals.some(({ measured }) => measured)) return
        const totals = positionTotals
          .filter(({ value }) => Number.isFinite(value))
        const average = totals.reduce((total, entry) => total + entry.value, 0) / totals.length
        totals.forEach(({ team, value }) => {
          const advantage = value - average
          if (!largest || advantage > largest.value) {
            largest = { team, position, value: advantage }
          }
        })
      })
      return [metric, largest]
    }),
  )

  return {
    top25Overall: rank(players, 'vorpPerGame', TOP_PLAYER_COUNT),
    tierProfiles: Object.fromEntries(
      POSITIONS.map((position) => [position, getTierProfile(players, position)]),
    ),
    positionalEdges,
    topPlayers: Object.fromEntries(
      PLAYER_METRICS.map((metric) => [metric, rank(players, metric)]),
    ),
    positionPlayers: Object.fromEntries(
      POSITIONS.map((position) => [
        position,
        Object.fromEntries(
          PLAYER_METRICS.map((metric) => [
            metric,
            rank(players.filter((player) => player.position === position), metric),
          ]),
        ),
      ]),
    ),
    topTeams: Object.fromEntries(
      METRICS.map((metric) => [metric, rank(teamAggregates, metric)]),
    ),
    positionalAdvantages,
  }
}
