import { fireEvent, render, screen, within } from '@testing-library/react'
import Dashboard from './Dashboard.jsx'
import { labelPlayersByRoster } from './sleeperApi.js'

const leagueData = {
  league: { total_rosters: 1 },
  scoringSettings: { pass_yd: 1, rush_yd: 1 },
  rosterSettings: ['QB', 'RB'],
  players: {
    q1: { full_name: 'Quarterback One', position: 'QB', stats: { pass_yd: 100 }, rosterStatus: 'rostered' },
    q2: { full_name: 'Quarterback Two', position: 'QB', stats: { pass_yd: 70 }, rosterStatus: 'rostered' },
    q3: { full_name: 'Quarterback Three', position: 'QB', stats: { pass_yd: 40 }, rosterStatus: 'free_agent' },
    r1: { full_name: 'Running Back One', position: 'RB', projections: { rush_yd: 90 }, rosterStatus: 'rostered' },
    r2: { full_name: 'Running Back Two', position: 'RB', stats: { rush_yd: 40 }, rosterStatus: 'free_agent' },
    unknown: { full_name: 'Unknown Player', position: 'QB', rosterStatus: 'free_agent' },
  },
}

function row(name) {
  return within(within(screen.getByRole('table', { name: 'Player values' }))
    .getByRole('row', { name: new RegExp(name) }))
}

function playerOrder() {
  return within(screen.getByRole('table', { name: 'Player values' }))
    .getAllByRole('row').slice(1).map((item) => within(item).getByRole('rowheader').textContent)
}

test('keeps the player table keyboard-scrollable and indicates the selected sort and position', () => {
  render(<Dashboard leagueData={leagueData} />)

  const scrollRegion = screen.getByRole('region', { name: 'Scrollable player values' })
  expect(scrollRegion.tabIndex).toBe(0)
  expect(scrollRegion.className).toContain('overflow-x-auto')
  expect(scrollRegion.className).toContain('overflow-y-auto')
  expect(scrollRegion.className).toContain('max-h-[34rem]')
  expect(within(scrollRegion).getByRole('table', { name: 'Player values' })).toBeTruthy()
  expect(within(scrollRegion).getByRole('columnheader', { name: 'FP' })).toBeTruthy()
  const sortButton = within(scrollRegion).getByRole('button', { name: 'VORP' })
  expect(sortButton.textContent).toContain('↓')
  fireEvent.click(sortButton)
  expect(sortButton.textContent).toContain('↑')
  const position = screen.getByRole('combobox', { name: 'Position' })
  expect([...position.options].map((option) => option.textContent)).toEqual(['All', 'QB', 'RB', 'WR', 'TE', 'K'])
  expect(position.value).toBe('All')
  fireEvent.change(position, { target: { value: 'QB' } })
  expect(position.value).toBe('QB')
})

test('displays calculated values and filters positions without recalculating baselines', () => {
  render(<Dashboard leagueData={leagueData} />)

  expect(row('Quarterback One').getByText('100.00')).toBeTruthy()
  expect(row('Quarterback One').getAllByText('30.00')).toHaveLength(2)
  expect(row('Unknown Player').getAllByText('—')).toHaveLength(6)
  expect(screen.getByText(/unavailable without player performance data/)).toBeTruthy()

  fireEvent.change(screen.getByLabelText('Position'), { target: { value: 'QB' } })
  expect(screen.getByLabelText('Position').value).toBe('QB')
  expect(within(screen.getByRole('table', { name: 'Player values' }))
    .queryByRole('row', { name: /Running Back One/ })).toBeNull()
  expect(row('Quarterback One').getAllByText('30.00')).toHaveLength(2)
  fireEvent.change(screen.getByLabelText('Position'), { target: { value: 'TE' } })
  expect(screen.getByText('No players found for these filters.')).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Position'), { target: { value: 'All' } })
  expect(row('Running Back One').getByRole('rowheader')).toBeTruthy()
})

test('switches VORP replacement methods while retaining the VORS starter baseline', () => {
  render(<Dashboard leagueData={leagueData} />)
  fireEvent.change(screen.getByLabelText('Replacement-level method'), { target: { value: 'free-agent' } })
  expect(row('Quarterback One').getByText('60.00')).toBeTruthy()
  expect(row('Quarterback One').getByText('30.00')).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Replacement-level method'), { target: { value: 'rank-based' } })
  expect(row('Quarterback One').getAllByText('30.00')).toHaveLength(2)
})

test('sorts each value in both directions and keeps unavailable values last', () => {
  render(<Dashboard leagueData={leagueData} />)
  expect(playerOrder()[0]).toBe('Running Back One')
  fireEvent.click(screen.getByRole('button', { name: 'VORP' }))
  expect(playerOrder()[0]).toBe('Quarterback Three')
  expect(playerOrder().at(-1)).toBe('Unknown Player')

  fireEvent.click(screen.getByRole('button', { name: 'FP' }))
  expect(playerOrder()[0]).toBe('Quarterback One')
  expect(screen.getByRole('columnheader', { name: 'FP' }).getAttribute('aria-sort')).toBe('descending')
  fireEvent.click(screen.getByRole('button', { name: 'FP' }))
  expect(playerOrder()[0]).toBe('Quarterback Three')
  expect(playerOrder().at(-1)).toBe('Unknown Player')

  fireEvent.click(screen.getByRole('button', { name: 'VORS' }))
  expect(playerOrder()[0]).toBe('Running Back One')
  fireEvent.click(screen.getByRole('button', { name: 'VORS' }))
  expect(playerOrder()[0]).toBe('Quarterback Three')
  expect(playerOrder().at(-1)).toBe('Unknown Player')
})

test('does not display fabricated scores when league settings are unavailable', () => {
  render(<Dashboard leagueData={{ ...leagueData, scoringSettings: {} }} />)
  expect(row('Quarterback One').getAllByText('—')).toHaveLength(6)
  expect(screen.getByText(/unavailable without player performance data/)).toBeTruthy()
})

test.each([[], undefined])('does not display fabricated scores without roster settings (%s)', (rosterSettings) => {
  render(<Dashboard leagueData={{ ...leagueData, rosterSettings }} />)
  expect(row('Quarterback One').getAllByText('—')).toHaveLength(6)
  expect(screen.getByText(/unavailable without player performance data/)).toBeTruthy()

  fireEvent.change(screen.getByLabelText('Replacement-level method'), { target: { value: 'free-agent' } })
  expect(row('Quarterback One').getAllByText('—')).toHaveLength(6)
})

test('displays and sorts per-game values and ranks players without changing season totals', () => {
  const data = {
    ...leagueData,
    players: {
      q1: { full_name: 'Quarterback One', position: 'QB', stats: { pass_yd: 100, gp: 10 }, rosterStatus: 'rostered' },
      q2: { full_name: 'Quarterback Two', position: 'QB', stats: { pass_yd: 70, gp: 5 }, rosterStatus: 'rostered' },
      q3: { full_name: 'Quarterback Three', position: 'QB', stats: { pass_yd: 40, gp: 2 }, rosterStatus: 'free_agent' },
      partial: { full_name: 'Partial', position: 'QB', stats: { pass_yd: 20 }, rosterStatus: 'free_agent' },
      gamesOnly: { full_name: 'Games Only', position: 'QB', stats: { gp: 4 } },
    },
  }
  render(<Dashboard leagueData={data} />)

  expect(row('Quarterback One').getByText('100.00')).toBeTruthy()
  expect(row('Quarterback One').getByText('10.00')).toBeTruthy()
  expect(row('Quarterback One').getAllByText('-4.00')).toHaveLength(2)
  expect(row('Partial').getAllByText('—')).toHaveLength(3)
  expect(row('Games Only').getAllByText('—')).toHaveLength(6)
  const summary = within(screen.getByRole('region', { name: 'Summary insights' }))
  for (const label of ['VORP/G', 'VORS/G']) {
    expect(within(summary.getByRole('table', { name: `Top players overall by ${label}` }))
      .getAllByRole('rowheader')[0].textContent).toBe('Quarterback Three')
    fireEvent.click(screen.getByRole('button', { name: label }))
    expect(playerOrder()[0]).toBe('Quarterback Three')
    fireEvent.click(screen.getByRole('button', { name: label }))
    expect(playerOrder()[0]).toBe('Quarterback One')
    expect(playerOrder().at(-1)).toBe('Games Only')
  }
  fireEvent.click(screen.getByRole('button', { name: 'Fantasy points/G' }))
  expect(playerOrder()[0]).toBe('Quarterback Three')
  fireEvent.change(screen.getByLabelText('Replacement-level method'), { target: { value: 'free-agent' } })
  expect(row('Quarterback One').getByText('-10.00')).toBeTruthy()
  expect(row('Quarterback One').getByText('-4.00')).toBeTruthy()
})

test('displays overall player rankings and team totals', () => {
  const data = {
    ...leagueData,
    league: { total_rosters: 2 },
    rosterSettings: ['QB', 'RB', 'WR'],
    users: [
      { user_id: 'a', display_name: 'Team A' },
      { user_id: 'b', display_name: 'Team B' },
    ],
    rosters: [
      { roster_id: 1, owner_id: 'a' },
      { roster_id: 2, owner_id: 'b' },
    ],
    players: {
      a1: { full_name: 'A Quarterback', position: 'QB', stats: { pass_yd: 100 }, roster: { rosterId: 1, ownerId: 'a' } },
      a2: { full_name: 'A Running Back', position: 'RB', stats: { rush_yd: 30 }, roster: { rosterId: 1, ownerId: 'a' } },
      a3: { full_name: 'A Receiver', position: 'WR', stats: { rush_yd: 10 }, roster: { rosterId: 1, ownerId: 'a' } },
      b1: { full_name: 'B Quarterback', position: 'QB', stats: { pass_yd: 20 }, roster: { rosterId: 2, ownerId: 'b' } },
      b2: { full_name: 'B Running Back', position: 'RB', stats: { rush_yd: 90 }, roster: { rosterId: 2, ownerId: 'b' } },
      b3: { full_name: 'B Receiver', position: 'WR', stats: { rush_yd: 60 }, roster: { rosterId: 2, ownerId: 'b' } },
      q3: { full_name: 'Free Agent QB', position: 'QB', stats: { pass_yd: 10 }, roster: { rosterId: null } },
      r3: { full_name: 'Free Agent RB', position: 'RB', stats: { rush_yd: 10 }, roster: { rosterId: null } },
      w3: { full_name: 'Free Agent WR', position: 'WR', stats: { rush_yd: 5 }, roster: { rosterId: null } },
    },
  }

  render(<Dashboard leagueData={data} />)

  const summary = within(screen.getByRole('region', { name: 'Summary insights' }))
  expect(within(summary.getByRole('table', { name: 'Top players overall by VORP' }))
    .getAllByRole('rowheader').map((header) => header.textContent)).toEqual([
    'A Quarterback', 'B Running Back', 'B Receiver',
  ])
  expect(within(summary.getByRole('table', { name: 'Top teams by VORP' }))
    .getAllByRole('rowheader').map((header) => header.textContent)[0]).toBe('Team B')
})

test('shows only dark tier profile and team edge tiles above the player table', () => {
  const players = Object.fromEntries(
    ['QB', 'RB'].flatMap((position) => Array.from({ length: 10 }, (_, index) => {
      const id = `${position.toLowerCase()}${index}`
      const rosterId = index % 2 + 1
      return [id, {
        full_name: `${position} Player ${index}`,
        position,
        team: 'NFL',
        stats: {
          ...(position === 'QB' ? { pass_yd: 100 + index * 10 } : { rush_yd: 100 + index * 10 }),
          gp: 10,
        },
        roster: { rosterId, ownerId: rosterId === 1 ? 'a' : 'b' },
      }]
    })),
  )
  render(<Dashboard leagueData={{
    ...leagueData,
    league: { total_rosters: 2 },
    rosterSettings: ['QB', 'RB'],
    rosters: [
      { roster_id: 1, owner_id: 'a' },
      { roster_id: 2, owner_id: 'b' },
    ],
    users: [
      { user_id: 'a', metadata: { team_name: 'Team A' } },
      { user_id: 'b', metadata: { team_name: 'Team B' } },
    ],
    players,
  }} />)

  const section = screen.getByRole('region', { name: 'Positional Insights' })
  expect(screen.queryByRole('table', { name: 'Top 25 Overall (VORP/G)' })).toBeNull()
  expect(screen.queryByRole('heading', { name: 'Top players by position' })).toBeNull()
  expect(screen.queryByRole('heading', { name: 'Largest positional advantage' })).toBeNull()
  for (const position of ['QB', 'RB', 'WR', 'TE', 'K']) {
    expect(screen.queryByRole('region', { name: `Top ${position} players` })).toBeNull()
    for (const metric of ['VORP', 'VORS', 'VORP/G', 'VORS/G']) {
      expect(screen.queryByRole('table', { name: `Top ${position} players by ${metric}` })).toBeNull()
    }
  }
  for (const metric of ['VORP', 'VORS']) {
    expect(screen.queryByLabelText(`Largest positional advantage by ${metric}`)).toBeNull()
  }
  expect(within(section).getByLabelText('QB tier profile').textContent).toContain('Top 10 avg VORP/G')
  expect(within(section).getByLabelText('RB team positional edge').textContent).toContain('Edge')
  expect(within(section).getByLabelText('QB tier profile').className).toContain('bg-surface')
  expect(within(section).getByLabelText('RB team positional edge').className).toContain('bg-surface-raised')
  expect(within(section).getByLabelText('QB tier profile').className).not.toContain('bg-white')
  expect(section.compareDocumentPosition(screen.getByRole('table', { name: 'Player values' }))
    & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

const rosters = [
  { roster_id: 1, owner_id: 'a', players: ['q1', 'r1'], reserve: ['te'], taxi: ['wr'] },
  { roster_id: 2, owner_id: 'b', players: ['q2'] },
  { roster_id: 3, owner_id: 'c', players: [] },
  { roster_id: 4, owner_id: null, players: ['k'] },
]
const users = [
  { user_id: 'a', display_name: 'Owner A', username: 'owner-a', metadata: { team_name: 'Team A', avatar: 'https://example.com/team-a.png' }, avatar: 'unused-avatar' },
  { user_id: 'b', display_name: 'Team B', avatar: 'team-b-avatar' },
  { user_id: 'c', username: 'team-c' },
]
const teamLeagueData = {
  ...leagueData,
  rosters,
  users,
  players: labelPlayersByRoster({
    ...leagueData.players,
    q1: { ...leagueData.players.q1, team: 'BUF' },
    q2: { ...leagueData.players.q2, team: 'KC' },
    wr: { full_name: 'Receiver', position: 'WR', team: 'SEA' },
    te: { full_name: 'Tight End', position: 'TE', team: 'BAL' },
    k: { full_name: 'Kicker', position: 'K', team: 'DAL' },
  }, rosters, users),
}

test('renders distinct position badges for all supported positions', () => {
  render(<Dashboard leagueData={teamLeagueData} />)

  const badges = [
    ['Quarterback One', 'QB', 'text-cyan-300'],
    ['Running Back One', 'RB', 'text-green-300'],
    ['Receiver', 'WR', 'text-blue-300'],
    ['Tight End', 'TE', 'text-violet-300'],
    ['Kicker', 'K', 'text-amber-300'],
  ]
  badges.forEach(([name, position, color]) => {
    const badge = row(name).getByText(position)
    expect(badge.className).toContain('rounded-full')
    expect(badge.className).toContain(color)
  })
})

test('lists every league team and displays NFL teams, preferred team names, and available avatars', () => {
  render(<Dashboard leagueData={teamLeagueData} />)

  const teamSelect = screen.getByRole('combobox', { name: 'League team' })
  expect([...teamSelect.options].map((option) => option.textContent)).toEqual([
    'All teams', 'Team A', 'Team B', 'team-c', 'Team 4', 'Free Agents/Waivers',
  ])
  const playerTable = within(screen.getByRole('table', { name: 'Player values' }))
  expect(playerTable.getByRole('columnheader', { name: 'NFL team' })).toBeTruthy()
  expect(playerTable.getByRole('columnheader', { name: 'League team' })).toBeTruthy()
  expect(row('Quarterback One').getByText('BUF')).toBeTruthy()
  expect(row('Quarterback One').getByText('Team A')).toBeTruthy()
  expect(row('Quarterback One').getByRole('presentation').getAttribute('src')).toBe('https://example.com/team-a.png')
  expect(row('Quarterback Two').getByRole('presentation').getAttribute('src')).toBe('https://sleepercdn.com/avatars/thumbs/team-b-avatar')
  expect(row('Kicker').getByText('Team 4')).toBeTruthy()
  expect(row('Kicker').queryByRole('presentation')).toBeNull()
  expect(row('Quarterback Three').getByText('Free Agent')).toBeTruthy()
  expect(row('Quarterback Three').getByText('FA')).toBeTruthy()
  expect(row('Quarterback Three').getByText('N/A')).toBeTruthy()
  expect(row('Quarterback Three').queryByRole('presentation')).toBeNull()
  expect(row('Quarterback One').queryByText('FA')).toBeNull()
  fireEvent.change(teamSelect, { target: { value: '1' } })
  expect(playerOrder()).toEqual(expect.arrayContaining(['Quarterback One', 'Running Back One', 'Receiver', 'Tight End']))
  expect(playerOrder()).toHaveLength(4)
  fireEvent.change(teamSelect, { target: { value: '2' } })
  expect(playerOrder()).toEqual(['Quarterback Two'])
  fireEvent.change(teamSelect, { target: { value: '3' } })
  expect(playerOrder()).toEqual([])
  expect(screen.getByText('No players found for these filters.')).toBeTruthy()
  fireEvent.change(teamSelect, { target: { value: '4' } })
  expect(playerOrder()).toEqual(['Kicker'])
})

test.each(['QB', 'RB', 'WR', 'TE', 'K'])('filters the player table by %s using the dropdown', (position) => {
  render(<Dashboard leagueData={teamLeagueData} />)
  fireEvent.change(screen.getByLabelText('Position'), { target: { value: position } })
  const rows = within(screen.getByRole('table', { name: 'Player values' })).getAllByRole('row').slice(1)
  expect(rows.length).toBeGreaterThan(0)
  rows.forEach((item) => expect(within(item).getByText(position)).toBeTruthy())
})

test('intersects team and position filters while preserving sorting, replacement method, and summaries', () => {
  render(<Dashboard leagueData={teamLeagueData} />)
  const summaries = screen.getByRole('region', { name: 'Summary insights' })
  fireEvent.change(screen.getByLabelText('Replacement-level method'), { target: { value: 'free-agent' } })
  const summaryBeforeFiltering = summaries.textContent
  fireEvent.click(screen.getByRole('button', { name: 'FP' }))
  fireEvent.click(screen.getByRole('button', { name: 'FP' }))
  const teamSelect = screen.getByLabelText('League team')
  const positionSelect = screen.getByLabelText('Position')

  fireEvent.change(teamSelect, { target: { value: '1' } })
  expect(playerOrder()).toEqual(['Running Back One', 'Quarterback One', 'Receiver', 'Tight End'])
  fireEvent.change(positionSelect, { target: { value: 'QB' } })
  expect(playerOrder()).toEqual(['Quarterback One'])
  expect(row('Quarterback One').getByText('60.00')).toBeTruthy()
  expect(row('Quarterback One').getByText('30.00')).toBeTruthy()
  fireEvent.change(teamSelect, { target: { value: 'free-agent' } })
  expect(playerOrder()).toEqual(['Quarterback Three', 'Unknown Player'])
  fireEvent.change(positionSelect, { target: { value: 'RB' } })
  expect(playerOrder()).toEqual(['Running Back Two'])
  fireEvent.change(positionSelect, { target: { value: 'All' } })
  expect(playerOrder()).toEqual(['Quarterback Three', 'Running Back Two', 'Unknown Player'])
  fireEvent.change(teamSelect, { target: { value: 'All' } })
  expect(playerOrder()[0]).toBe('Quarterback Three')
  expect(playerOrder().at(-1)).toBe('Kicker')
  expect(screen.getByRole('columnheader', { name: 'FP' }).getAttribute('aria-sort')).toBe('ascending')
  expect(screen.getByLabelText('Replacement-level method').value).toBe('free-agent')
  expect(summaries.textContent).toBe(summaryBeforeFiltering)
})

test('limits rows to the first 50 after applying the current sort order', () => {
  const players = Object.fromEntries(Array.from({ length: 60 }, (_, index) => {
    const id = `qb-${index}`
    return [id, {
      full_name: `Quarterback ${index}`,
      position: 'QB',
      stats: { pass_yd: index + 1 },
    }]
  }))
  render(<Dashboard leagueData={{ ...leagueData, players }} />)

  expect(playerOrder()).toHaveLength(50)
  expect(playerOrder()[0]).toBe('Quarterback 59')
  expect(playerOrder().at(-1)).toBe('Quarterback 10')

  fireEvent.click(screen.getByRole('button', { name: 'FP' }))
  fireEvent.click(screen.getByRole('button', { name: 'FP' }))
  expect(playerOrder()).toHaveLength(50)
  expect(playerOrder()[0]).toBe('Quarterback 0')
  expect(playerOrder().at(-1)).toBe('Quarterback 49')
})
