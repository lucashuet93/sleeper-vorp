import { calculateSummaryInsights } from './summaryInsights.js'

const players = [
  { id: 'a-qb', name: 'A QB', position: 'QB', teamId: '1', vorp: 10, vors: 8 },
  { id: 'a-rb', name: 'A RB', position: 'RB', teamId: '1', vorp: 3, vors: 4 },
  { id: 'a-wr', name: 'A WR', position: 'WR', teamId: '1', vorp: 1, vors: 1 },
  { id: 'b-qb', name: 'B QB', position: 'QB', teamId: '2', vorp: 2, vors: 1 },
  { id: 'b-rb', name: 'B RB', position: 'RB', teamId: '2', vorp: 9, vors: 3 },
  { id: 'b-wr', name: 'B WR', position: 'WR', teamId: '2', vorp: 6, vors: 5 },
  { id: 'no-score', name: 'Unknown', position: 'QB', teamId: '1', vorp: null, vors: null },
]

test('ranks available player values overall and separately by position', () => {
  const result = calculateSummaryInsights(players)

  expect(result.topPlayers.vorp.map(({ id }) => id)).toEqual(['a-qb', 'b-rb', 'b-wr'])
  expect(result.topPlayers.vors.map(({ id }) => id)).toEqual(['a-qb', 'b-wr', 'a-rb'])
  expect(result.positionPlayers.QB.vorp.map(({ id }) => id)).toEqual(['a-qb', 'b-qb'])
  expect(result.positionPlayers.TE.vors).toEqual([])
})

test('ranks per-game player metrics independently of total and team values', () => {
  const result = calculateSummaryInsights([
    { ...players[0], vorpPerGame: 1, vorsPerGame: 2 },
    { ...players[1], vorpPerGame: 4, vorsPerGame: 3 },
    { ...players[2], vorpPerGame: null, vorsPerGame: null },
  ], [{ roster_id: 1 }])
  expect(result.topPlayers.vorpPerGame.map(({ id }) => id)).toEqual(['a-rb', 'a-qb'])
  expect(result.positionPlayers.QB.vorsPerGame.map(({ id }) => id)).toEqual(['a-qb'])
  expect(result.topPlayers.vorp[0].id).toBe('a-qb')
  expect(result.topTeams.vorp[0].vorp).toBe(14)
})

test('builds the top 25 and positional tier profiles from per-game rankings', () => {
  const players = Array.from({ length: 30 }, (_, index) => ({
    id: `qb-${index}`,
    position: 'QB',
    vorpPerGame: 30 - index,
    vorsPerGame: 60 - index * 2,
  }))
  players.push(...Array.from({ length: 10 }, (_, index) => ({
    id: `rb-${index}`,
    position: 'RB',
    vorpPerGame: 1,
    vorsPerGame: 2,
  })))

  const result = calculateSummaryInsights(players)
  expect(result.top25Overall).toHaveLength(25)
  expect(result.top25Overall[0].id).toBe('qb-0')
  expect(result.top25Overall.at(-1).id).toBe('qb-24')
  expect(result.tierProfiles.QB).toMatchObject({
    averageVorpPerGame: 25.5,
    averageVorsPerGame: 51,
    vorpDropoff: 9,
    vorsDropoff: 18,
    label: 'Top-heavy position',
  })
  expect(result.tierProfiles.RB).toMatchObject({
    averageVorpPerGame: 1,
    averageVorsPerGame: 2,
    vorpDropoff: 0,
    vorsDropoff: 0,
    label: 'Flat top tier',
  })
  expect(result.tierProfiles.TE).toMatchObject({
    vorpDropoff: null,
    vorsDropoff: null,
    label: 'Insufficient data',
  })
})

test('finds team positional edges from the best per-game starters at each position', () => {
  const result = calculateSummaryInsights([
    { id: 'a1', position: 'RB', teamId: '1', vorpPerGame: 10 },
    { id: 'a2', position: 'RB', teamId: '1', vorpPerGame: 8 },
    { id: 'a3', position: 'RB', teamId: '1', vorpPerGame: 7 },
    { id: 'b1', position: 'RB', teamId: '2', vorpPerGame: 3 },
    { id: 'b2', position: 'RB', teamId: '2', vorpPerGame: 2 },
  ], [
    { roster_id: 1, owner_id: 'a' },
    { roster_id: 2, owner_id: 'b' },
  ], [
    { user_id: 'a', metadata: { team_name: 'Team A' } },
    { user_id: 'b', metadata: { team_name: 'Team B' } },
  ], ['RB'])

  expect(result.positionalEdges.RB).toEqual({
    position: 'RB',
    team: { id: '1', name: 'Team A' },
    total: 10,
    leagueAverage: 6.5,
    value: 3.5,
  })
  expect(result.positionalEdges.QB).toBeNull()
})

test('includes shared-slot starters once when calculating positional edges', () => {
  const result = calculateSummaryInsights([
    { id: 'a1', position: 'RB', teamId: '1', vorpPerGame: 10 },
    { id: 'a2', position: 'RB', teamId: '1', vorpPerGame: 9 },
    { id: 'b1', position: 'RB', teamId: '2', vorpPerGame: 11 },
    { id: 'b2', position: 'RB', teamId: '2', vorpPerGame: 1 },
  ], [{ roster_id: 1 }, { roster_id: 2 }], [], ['RB', 'FLEX', 'BN'])

  expect(result.positionalEdges.RB).toMatchObject({
    team: { id: '1' }, total: 19, leagueAverage: 15.5, value: 3.5,
  })
})

test('reassigns overlapping shared slots and fills them with eligible players only', () => {
  const players = [
    { id: 'rb', position: 'RB', teamId: '1', vorpPerGame: 10 },
    { id: 'te', position: 'TE', teamId: '1', vorpPerGame: 9 },
    { id: 'qb', position: 'QB', teamId: '1', vorpPerGame: 8 },
    { id: 'wr', position: 'WR', teamId: '1', vorpPerGame: 7 },
    { id: 'k', position: 'K', teamId: '1', vorpPerGame: 20 },
  ]
  const slots = ['FLEX', 'WRRB_FLEX', 'SUPER_FLEX', 'BN']
  const result = calculateSummaryInsights(players, [{ roster_id: 1 }], [], slots)
  const reversed = calculateSummaryInsights(players, [{ roster_id: 1 }], [], [...slots].reverse())

  expect(result.positionalEdges).toEqual(reversed.positionalEdges)
  expect(result.positionalEdges.RB.total).toBe(10)
  expect(result.positionalEdges.TE.total).toBe(9)
  expect(result.positionalEdges.QB.total).toBe(8)
  expect(result.positionalEdges.WR.total).toBe(0)
  expect(result.positionalEdges.K).toBeNull()
})

test('uses negative starters and does not count a player twice across slots', () => {
  const result = calculateSummaryInsights([
    { id: 'rb', position: 'RB', teamId: '1', vorpPerGame: -4 },
    { id: 'wr', position: 'WR', teamId: '1', vorpPerGame: -5 },
  ], [{ roster_id: 1 }], [], ['RB', 'FLEX', 'SUPER_FLEX'])

  expect(result.positionalEdges.RB.total).toBe(-4)
  expect(result.positionalEdges.WR.total).toBe(-5)
})

test('uses eligible receiving-flex players and retains partially measured positions', () => {
  const result = calculateSummaryInsights([
    { id: 'a1', position: 'TE', teamId: '1', vorpPerGame: 3 },
    { id: 'a2', position: 'TE', teamId: '1', vorpPerGame: null },
    { id: 'b1', position: 'RB', teamId: '2', vorpPerGame: 20 },
    { id: 'b2', position: 'WR', teamId: '2', vorpPerGame: 2 },
  ], [{ roster_id: 1 }, { roster_id: 2 }], [], ['REC_FLEX'])

  expect(result.positionalEdges.TE).toMatchObject({
    team: { id: '1' }, total: 3, leagueAverage: 1.5, value: 1.5,
  })
  expect(result.positionalEdges.WR).toMatchObject({
    team: { id: '2' }, total: 2, leagueAverage: 1, value: 1,
  })
  expect(result.positionalEdges.RB).toBeNull()
})

test('excludes unmeasured populated positions but includes empty teams in edge averages', () => {
  const rosters = [{ roster_id: 1 }, { roster_id: 2 }, { roster_id: 3 }]
  const players = [
    { id: 'a', position: 'QB', teamId: '1', vorpPerGame: -4 },
    { id: 'b', position: 'QB', teamId: '2', vorpPerGame: null },
  ]
  const result = calculateSummaryInsights(players, rosters, [], ['QB'])

  expect(result.positionalEdges.QB).toMatchObject({
    team: { id: '3' }, total: 0, leagueAverage: -2, value: 2,
  })
  expect(calculateSummaryInsights(players, rosters.slice(0, 2), [], ['QB']).positionalEdges.QB)
    .toMatchObject({ team: { id: '1' }, total: -4, leagueAverage: -4, value: 0 })
  expect(calculateSummaryInsights(players.slice(1), rosters, [], ['QB']).positionalEdges.QB).toBeNull()
})

test('excludes reserve and taxi players from starters without changing quick-hit aggregates', () => {
  const result = calculateSummaryInsights([
    { id: 'a1', position: 'RB', teamId: '1', vorpPerGame: 10, vorp: 10, vors: 10 },
    { id: 'a2', position: 'RB', teamId: '1', vorpPerGame: 9, vorp: 9, vors: 9 },
    { id: 'b1', position: 'RB', teamId: '2', vorpPerGame: 8, vorp: 8, vors: 8 },
    { id: 'b2', position: 'RB', teamId: '2', vorpPerGame: 7, vorp: 7, vors: 7 },
    { id: '42', position: 'RB', teamId: '2', vorpPerGame: 100, vorp: 100, vors: 100 },
    { id: 'taxi', position: 'RB', teamId: '2', vorpPerGame: 90, vorp: 90, vors: 90 },
  ], [
    { roster_id: 1 },
    { roster_id: 2, reserve: [42], taxi: ['taxi'] },
  ], [], ['RB', 'FLEX'])

  expect(result.positionalEdges.RB).toMatchObject({
    team: { id: '1' }, total: 19, leagueAverage: 17, value: 2,
  })
  expect(result.topTeams.vorp[0]).toMatchObject({ id: '2', vorp: 205 })
  expect(result.positionalAdvantages.vorp).toMatchObject({
    position: 'RB', team: { id: '2' }, value: 93,
  })
})

test('checks positional data availability using only eligible players', () => {
  const rosters = [
    { roster_id: 1 },
    { roster_id: 2, reserve: ['reserved'] },
    { roster_id: 3, taxi: ['taxi'] },
  ]
  const players = [
    { id: 'active', position: 'QB', teamId: '1', vorpPerGame: -4 },
    { id: 'unmeasured', position: 'QB', teamId: '2', vorpPerGame: null },
    { id: 'reserved', position: 'QB', teamId: '2', vorpPerGame: 50 },
    { id: 'taxi', position: 'QB', teamId: '3', vorpPerGame: 40 },
  ]
  const result = calculateSummaryInsights(players, rosters, [], ['QB'])

  expect(result.positionalEdges.QB).toMatchObject({
    team: { id: '3' }, total: 0, leagueAverage: -2, value: 2,
  })
  expect(calculateSummaryInsights(players.slice(1), rosters, [], ['QB']).positionalEdges.QB).toBeNull()
})

test('sums team aggregates and finds the strongest positional surplus over league average', () => {
  const result = calculateSummaryInsights(players, [
    { roster_id: 1, owner_id: 'a' },
    { roster_id: 2, owner_id: 'b' },
  ], [
    { user_id: 'a', display_name: 'Team A' },
    { user_id: 'b', username: 'team-b' },
  ])

  expect(result.topTeams.vorp).toMatchObject([
    { name: 'team-b', vorp: 17 },
    { name: 'Team A', vorp: 14 },
  ])
  expect(result.topTeams.vors.map(({ name }) => name)).toEqual(['Team A', 'team-b'])
  expect(result.positionalAdvantages.vorp).toMatchObject({
    position: 'QB',
    value: 4,
    team: { name: 'Team A' },
  })

  expect(result.positionalAdvantages.vors).toMatchObject({
    position: 'QB',
    value: 3.5,
    team: { name: 'Team A' },
  })
})

test('prefers Sleeper team names for team rankings and positional advantages', () => {
  const result = calculateSummaryInsights(players, [
    { roster_id: 1, owner_id: 'a' },
    { roster_id: 2, owner_id: 'b' },
  ], [
    { user_id: 'a', display_name: 'Owner A', metadata: { team_name: 'Team A' } },
    { user_id: 'b', username: 'owner-b', metadata: { team_name: 'Team B' } },
  ])

  expect(result.topTeams.vorp).toMatchObject([
    { name: 'Team B', vorp: 17 },
    { name: 'Team A', vorp: 14 },
  ])
  expect(result.positionalAdvantages.vorp.team.name).toBe('Team A')
})

test('counts empty positions as zero when finding positional advantages', () => {
  const result = calculateSummaryInsights([
    { position: 'QB', teamId: '1', vorp: 10, vors: 10 },
    { position: 'RB', teamId: '1', vorp: 20, vors: 20 },
    { position: 'RB', teamId: '2', vorp: 18, vors: 18 },
  ], [{ roster_id: 1 }, { roster_id: 2 }])

  for (const metric of ['vorp', 'vors']) {
    expect(result.positionalAdvantages[metric]).toMatchObject({
      position: 'QB',
      value: 5,
      team: { id: '1' },
    })
  }
})

test('excludes unavailable position scores while counting empty positions', () => {
  const result = calculateSummaryInsights([
    { position: 'QB', teamId: '1', vorp: 12, vors: null },
    { position: 'QB', teamId: '2', vorp: null, vors: 6 },
    { position: 'RB', teamId: '1', vorp: null, vors: null },
  ], [{ roster_id: 1 }, { roster_id: 2 }, { roster_id: 3 }])

  expect(result.positionalAdvantages.vorp).toMatchObject({
    position: 'QB', value: 6, team: { id: '1' },
  })
  expect(result.positionalAdvantages.vors).toMatchObject({
    position: 'QB', value: 3, team: { id: '2' },
  })
})

test('skips positions without measured scores and allows empty positions to lead', () => {
  const rosters = [{ roster_id: 1 }, { roster_id: 2 }]
  const unavailable = calculateSummaryInsights([
    { position: 'QB', teamId: '1', vorp: null, vors: null },
  ], rosters)
  expect(unavailable.positionalAdvantages).toEqual({ vorp: null, vors: null })

  const negative = calculateSummaryInsights([
    { position: 'QB', teamId: '1', vorp: -10, vors: -4 },
  ], rosters)
  expect(negative.positionalAdvantages.vorp).toMatchObject({
    position: 'QB', value: 5, team: { id: '2' },
  })
  expect(negative.positionalAdvantages.vors).toMatchObject({
    position: 'QB', value: 2, team: { id: '2' },
  })
})
