import { useEffect, useMemo, useState, type FormEvent } from 'react'
import './App.css'
import './Pages.css'
import './Auth.css'
import './BlueTheme.css'

type Employee = { id: number; firstName: string; lastName: string; email: string; phone: string; department: string; position: string; hireDate: string; status: 'Actif' | 'Congé' | 'Inactif' }
type TeamMember = Pick<Employee, 'id' | 'firstName' | 'lastName' | 'position'>
type Team = { id: number; name: string; description: string; createdAt: string; members: TeamMember[] }
type Leave = { id: number; employeeId: number; employee: Pick<Employee, 'id' | 'firstName' | 'lastName' | 'department' | 'position'>; startDate: string; endDate: string; reason: string; status: 'En attente' | 'Approuvée' | 'Refusée'; createdAt: string }
type Dashboard = { totalEmployees: number; activeEmployees: number; totalTeams: number; pendingLeaveRequests: number; employeesOnLeaveToday: number; departments: { department: string; count: number }[]; recentEmployees: { id: number; firstName: string; lastName: string; position: string; department: string; hireDate: string }[]; upcomingLeaves: { id: number; employeeName: string; startDate: string; endDate: string; status: string }[] }
type Page = 'overview' | 'employees' | 'teams' | 'leaves'
const API = import.meta.env.VITE_API_URL ?? 'http://localhost:5211/api'
const employeeDefaults = { firstName: '', lastName: '', email: '', phone: '', department: 'Design', position: '', hireDate: new Date().toISOString().slice(0, 10), status: 'Actif' as Employee['status'] }
const demo: Employee[] = [
  { id: 1, firstName: 'Amina', lastName: 'Diallo', email: 'amina.diallo@radius.com', phone: '+221 77 123 45 67', department: 'Design', position: 'Product designer', hireDate: '2023-04-12', status: 'Actif' },
  { id: 2, firstName: 'Lucas', lastName: 'Martin', email: 'lucas.martin@radius.com', phone: '+33 6 12 34 56 78', department: 'Engineering', position: 'Développeur senior', hireDate: '2022-09-05', status: 'Actif' },
  { id: 3, firstName: 'Fatou', lastName: 'Ndiaye', email: 'fatou.ndiaye@radius.com', phone: '+221 76 234 56 78', department: 'Marketing', position: 'Responsable marketing', hireDate: '2021-11-18', status: 'Congé' },
  { id: 4, firstName: 'Noah', lastName: 'Bernard', email: 'noah.bernard@radius.com', phone: '+33 7 98 76 54 32', department: 'Engineering', position: 'Développeur frontend', hireDate: '2024-02-01', status: 'Actif' },
  { id: 5, firstName: 'Sarah', lastName: 'Kone', email: 'sarah.kone@radius.com', phone: '+225 07 08 09 10 11', department: 'Ressources humaines', position: 'People partner', hireDate: '2023-07-24', status: 'Actif' },
]
const dateLabel = (date: string) => new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${date.slice(0, 10)}T12:00:00`))
const initials = (person: { firstName: string; lastName: string }) => `${person.firstName[0] ?? ''}${person.lastName[0] ?? ''}`.toUpperCase()

function App() {
  const [session, setSession] = useState<{ username: string } | null>(null)
  const [checkingSession, setCheckingSession] = useState(true)

  useEffect(() => {
    fetch(`${API}/auth/me`, { credentials: 'include' })
      .then(response => { if (!response.ok) throw new Error(); return response.json() as Promise<{ username: string }> })
      .then(setSession)
      .catch(() => setSession(null))
      .finally(() => setCheckingSession(false))
  }, [])

  const logout = async () => {
    try { await fetch(`${API}/auth/logout`, { method: 'POST', credentials: 'include' }) }
    finally { setSession(null) }
  }

  if (checkingSession) return <div className="auth-loading"><span className="brand-mark">r</span><span>Chargement de votre espace…</span></div>
  if (!session) return <LoginScreen onAuthenticated={setSession} />
  return <Workspace username={session.username} onLogout={() => void logout()} />
}

function Workspace({ username, onLogout }: { username: string; onLogout: () => void }) {
  const [page, setPage] = useState<Page>('overview')
  const [employees, setEmployees] = useState<Employee[]>([])
  const [teams, setTeams] = useState<Team[]>([])
  const [leaves, setLeaves] = useState<Leave[]>([])
  const [dashboard, setDashboard] = useState<Dashboard | null>(null)
  const [connected, setConnected] = useState(true)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [employeeModal, setEmployeeModal] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null)
  const [employeeForm, setEmployeeForm] = useState(employeeDefaults)
  const [teamModal, setTeamModal] = useState(false)
  const [editingTeam, setEditingTeam] = useState<Team | null>(null)
  const [teamForm, setTeamForm] = useState({ name: '', description: '', memberIds: [] as number[] })
  const [leaveModal, setLeaveModal] = useState(false)
  const [leaveForm, setLeaveForm] = useState({ employeeId: '', startDate: '', endDate: '', reason: '' })
  const [query, setQuery] = useState('')

  const loadData = async () => {
    try {
      const [employeeResponse, teamResponse, leaveResponse, dashboardResponse] = await Promise.all([
        fetch(`${API}/employees`, { credentials: 'include' }), fetch(`${API}/teams`, { credentials: 'include' }), fetch(`${API}/leave-requests`, { credentials: 'include' }), fetch(`${API}/dashboard`, { credentials: 'include' }),
      ])
      if (![employeeResponse, teamResponse, leaveResponse, dashboardResponse].every(response => response.ok)) throw new Error('Chargement impossible')
      const [employeeData, teamData, leaveData, dashboardData] = await Promise.all([employeeResponse.json(), teamResponse.json(), leaveResponse.json(), dashboardResponse.json()])
      setEmployees(employeeData); setTeams(teamData); setLeaves(leaveData); setDashboard(dashboardData); setConnected(true); setError('')
    } catch { setConnected(false); setEmployees(current => current.length ? current : demo); setError('Le backend est indisponible. Vérifiez la connexion à l’API.') }
  }

  useEffect(() => {
    Promise.all([fetch(`${API}/employees`, { credentials: 'include' }), fetch(`${API}/teams`, { credentials: 'include' }), fetch(`${API}/leave-requests`, { credentials: 'include' }), fetch(`${API}/dashboard`, { credentials: 'include' })]).then(async responses => {
      if (!responses.every(response => response.ok)) throw new Error('Chargement impossible')
      const [employeeData, teamData, leaveData, dashboardData] = await Promise.all(responses.map(response => response.json()))
      setEmployees(employeeData); setTeams(teamData); setLeaves(leaveData); setDashboard(dashboardData); setConnected(true)
    }).catch(() => { setEmployees(demo); setConnected(false) })
  }, [])
  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(''), 3000); return () => window.clearTimeout(timer) }, [notice])

  const filteredEmployees = useMemo(() => employees.filter(employee => `${employee.firstName} ${employee.lastName} ${employee.email} ${employee.department}`.toLowerCase().includes(query.toLowerCase())), [employees, query])
  const notify = (message: string) => { setNotice(message); setError('') }
  const request = async (url: string, init?: RequestInit) => {
    const response = await fetch(`${API}${url}`, { ...init, credentials: 'include' })
    if (!response.ok) { const body = await response.json().catch(() => null); throw new Error(body?.title ?? 'Une erreur est survenue.') }
    return response
  }

  const openEmployee = (employee?: Employee) => { setEditingEmployee(employee ?? null); setEmployeeForm(employee ? { ...employee } : employeeDefaults); setEmployeeModal(true); setError('') }
  const saveEmployee = async (event: FormEvent) => {
    event.preventDefault()
    try { await request(`/employees${editingEmployee ? `/${editingEmployee.id}` : ''}`, { method: editingEmployee ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(employeeForm) }); await loadData(); setEmployeeModal(false); notify(editingEmployee ? 'Employé mis à jour' : 'Employé ajouté') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Enregistrement impossible.') }
  }
  const deleteEmployee = async (employee: Employee) => {
    if (!window.confirm(`Supprimer ${employee.firstName} ${employee.lastName} ?`)) return
    try { await request(`/employees/${employee.id}`, { method: 'DELETE' }); await loadData(); notify('Employé supprimé') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Suppression impossible.') }
  }
  const openTeam = (team?: Team) => { setEditingTeam(team ?? null); setTeamForm(team ? { name: team.name, description: team.description, memberIds: team.members.map(member => member.id) } : { name: '', description: '', memberIds: [] }); setTeamModal(true); setError('') }
  const saveTeam = async (event: FormEvent) => {
    event.preventDefault()
    try { await request(`/teams${editingTeam ? `/${editingTeam.id}` : ''}`, { method: editingTeam ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(teamForm) }); await loadData(); setTeamModal(false); notify(editingTeam ? 'Équipe mise à jour' : 'Équipe créée') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Enregistrement impossible.') }
  }
  const deleteTeam = async (team: Team) => {
    if (!window.confirm(`Supprimer l’équipe ${team.name} ? Les employés resteront dans l’annuaire.`)) return
    try { await request(`/teams/${team.id}`, { method: 'DELETE' }); await loadData(); notify('Équipe supprimée') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Suppression impossible.') }
  }
  const createLeave = async (event: FormEvent) => {
    event.preventDefault()
    try { await request('/leave-requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...leaveForm, employeeId: Number(leaveForm.employeeId) }) }); await loadData(); setLeaveModal(false); setLeaveForm({ employeeId: '', startDate: '', endDate: '', reason: '' }); notify('Demande de congé envoyée') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Enregistrement impossible.') }
  }
  const updateLeave = async (leave: Leave, status: 'Approuvée' | 'Refusée') => {
    try { await request(`/leave-requests/${leave.id}/status`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) }); await loadData(); notify(status === 'Approuvée' ? 'Demande approuvée' : 'Demande refusée') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Mise à jour impossible.') }
  }
  const deleteLeave = async (leave: Leave) => {
    if (!window.confirm('Annuler cette demande de congé ?')) return
    try { await request(`/leave-requests/${leave.id}`, { method: 'DELETE' }); await loadData(); notify('Demande annulée') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Annulation impossible.') }
  }

  const navItems: { id: Page; label: string; icon: string; count?: number }[] = [
    { id: 'overview', label: 'Vue d’ensemble de l'application', icon: '▦' },
    { id: 'employees', label: 'Employés', icon: '♙', count: employees.length },
    { id: 'teams', label: 'Équipes', icon: '▤', count: teams.length },
    { id: 'leaves', label: 'Congés', icon: '◷', count: leaves.filter(leave => leave.status === 'En attente').length },
  ]
  const pageTitle = navItems.find(item => item.id === page)?.label ?? 'Vue d’ensemble'

  return <div className="app-shell">
    <aside className="sidebar"><a className="brand" href="#home" onClick={() => setPage('overview')}><span className="brand-mark">r</span><span>RADIUS<small>PEOPLE PLATFORM</small></span></a><div className="workspace"><span className="workspace-icon">R</span><span>Radius Studio<small>Espace de travail</small></span><span className="chevron">⌄</span></div><div className="nav-label">ESPACE DE TRAVAIL</div><nav>{navItems.map(item => <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => { setPage(item.id); setError('') }}><span>{item.icon}</span>{item.label}{item.count !== undefined && <b>{item.count}</b>}</button>)}</nav><div className="sidebar-bottom"><button className="profile"><span className="avatar avatar-profile">JD</span><span><strong>Jean Dupont</strong><small>Administrateur</small></span><span className="chevron">···</span></button></div></aside>
    <main className="main-area"><header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>{pageTitle}</strong></div><div className="top-actions"><button className="icon-button" aria-label="Notifications">♧<i /></button><span className="top-divider" /><button className="avatar avatar-profile" aria-label="Profil administrateur">{username.slice(0, 2).toUpperCase()}</button></div></header>
      <section className="content app-content">{!connected && <div className="connection-note">Mode aperçu · L’API est indisponible. Les actions de gestion nécessitent le backend.</div>}{error && <div className="connection-note error-note">{error}<button onClick={() => setError('')}>×</button></div>}
        {page === 'overview' && <Overview dashboard={dashboard} onNavigate={setPage} />}
        {page === 'employees' && <section><div className="heading-row"><div><div className="eyebrow">GESTION DES TALENTS</div><h1>Nos employés<span className="title-count">{employees.length}</span></h1><p className="subtitle">Gérez les profils et les informations de votre équipe.</p></div><button className="primary-button" onClick={() => openEmployee()}>＋ Ajouter un employé</button></div><div className="directory"><div className="directory-heading"><div><h2>Annuaire de l’équipe</h2><p>Retrouvez et gérez les membres de votre organisation.</p></div><label className="search-box"><span>⌕</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher un employé…" /></label></div><EmployeeTable employees={filteredEmployees} onEdit={openEmployee} onDelete={employee => void deleteEmployee(employee)} /></div></section>}
        {page === 'teams' && <section><div className="heading-row"><div><div className="eyebrow">ORGANISATION</div><h1>Équipes<span className="title-count">{teams.length}</span></h1><p className="subtitle">Créez vos équipes et gérez leurs membres.</p></div><button className="primary-button" onClick={() => openTeam()}>＋ Créer une équipe</button></div><div className="team-grid">{teams.map((team, index) => <article className="team-card" key={team.id}><div className="team-card-head"><span className={`team-symbol team-color-${index % 5}`}>{team.name.slice(0, 1).toUpperCase()}</span><div className="row-actions"><button title="Modifier" onClick={() => openTeam(team)}>✎</button><button title="Supprimer" onClick={() => void deleteTeam(team)}>⌫</button></div></div><h2>{team.name}</h2><p className="team-description">{team.description || 'Aucune description pour cette équipe.'}</p><div className="team-card-foot"><span>{team.members.length} membre{team.members.length > 1 ? 's' : ''}</span><div className="member-stack">{team.members.slice(0, 4).map(member => <span title={`${member.firstName} ${member.lastName}`} key={member.id}>{initials(member)}</span>)}{team.members.length > 4 && <span>+{team.members.length - 4}</span>}</div></div><div className="team-members">{team.members.length ? team.members.map(member => <div className="team-member" key={member.id}><span className="avatar avatar-1">{initials(member)}</span><span><strong>{member.firstName} {member.lastName}</strong><small>{member.position}</small></span></div>) : <div className="team-empty">Aucun membre affecté</div>}</div></article>)}{teams.length === 0 && <Empty title="Aucune équipe pour le moment" body="Créez une équipe et affectez-lui des employés." action="Créer une équipe" onAction={() => openTeam()} />}</div></section>}
        {page === 'leaves' && <section><div className="heading-row"><div><div className="eyebrow">TEMPS ET ABSENCES</div><h1>Demandes de congé<span className="title-count">{leaves.filter(leave => leave.status === 'En attente').length} en attente</span></h1><p className="subtitle">Consultez les absences et traitez les demandes de votre équipe.</p></div><button className="primary-button" onClick={() => { setLeaveForm({ employeeId: employees[0] ? String(employees[0].id) : '', startDate: '', endDate: '', reason: '' }); setLeaveModal(true); setError('') }}>＋ Nouvelle demande</button></div><LeaveSummary leaves={leaves} /><div className="directory leave-directory"><div className="directory-heading"><div><h2>Toutes les demandes</h2><p>Approuvez, refusez ou annulez les demandes en attente.</p></div></div><LeaveTable leaves={leaves} onUpdate={(leave, status) => void updateLeave(leave, status)} onDelete={leave => void deleteLeave(leave)} /></div></section>}
        <footer className="page-footer">© 2025 RADIUS <span>Conçu pour les équipes qui grandissent</span><a href="mailto:support@radius.com">Centre d’aide</a></footer>
      </section></main>
    <div className="logout-box"><span className="avatar avatar-profile">{username.slice(0, 2).toUpperCase()}</span><span className="logout-user">{username}<small>Administrateur</small></span><button className="logout-button" onClick={onLogout} aria-label="Se déconnecter" title="Se déconnecter">↪</button></div>
    {employeeModal && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setEmployeeModal(false) }}><form className="employee-modal" onSubmit={saveEmployee}><ModalHeading eyebrow="PROFIL EMPLOYÉ" title={editingEmployee ? 'Modifier le profil' : 'Ajouter un employé'} onClose={() => setEmployeeModal(false)} /><div className="form-grid"><label>Prénom<input required maxLength={80} value={employeeForm.firstName} onChange={event => setEmployeeForm({ ...employeeForm, firstName: event.target.value })} /></label><label>Nom<input required maxLength={80} value={employeeForm.lastName} onChange={event => setEmployeeForm({ ...employeeForm, lastName: event.target.value })} /></label><label className="full-field">Adresse e-mail<input required type="email" maxLength={180} value={employeeForm.email} onChange={event => setEmployeeForm({ ...employeeForm, email: event.target.value })} /></label><label>Téléphone<input maxLength={30} value={employeeForm.phone} onChange={event => setEmployeeForm({ ...employeeForm, phone: event.target.value })} /></label><label>Département<input required maxLength={100} value={employeeForm.department} onChange={event => setEmployeeForm({ ...employeeForm, department: event.target.value })} /></label><label>Poste<input required maxLength={120} value={employeeForm.position} onChange={event => setEmployeeForm({ ...employeeForm, position: event.target.value })} /></label><label>Date d’arrivée<input required type="date" value={employeeForm.hireDate} onChange={event => setEmployeeForm({ ...employeeForm, hireDate: event.target.value })} /></label><label>Statut<select value={employeeForm.status} onChange={event => setEmployeeForm({ ...employeeForm, status: event.target.value as Employee['status'] })}><option>Actif</option><option>Congé</option><option>Inactif</option></select></label></div><ModalActions onCancel={() => setEmployeeModal(false)} submit={editingEmployee ? 'Enregistrer' : 'Ajouter l’employé'} /></form></div>}
    {teamModal && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setTeamModal(false) }}><form className="employee-modal" onSubmit={saveTeam}><ModalHeading eyebrow="ORGANISATION" title={editingTeam ? 'Modifier l’équipe' : 'Créer une équipe'} onClose={() => setTeamModal(false)} /><div className="form-grid"><label className="full-field">Nom de l’équipe<input required maxLength={100} value={teamForm.name} onChange={event => setTeamForm({ ...teamForm, name: event.target.value })} placeholder="Ex. Produit" /></label><label className="full-field">Description<textarea maxLength={400} value={teamForm.description} onChange={event => setTeamForm({ ...teamForm, description: event.target.value })} placeholder="Quel est le rôle de cette équipe ?" /></label></div><div className="member-picker"><strong>Membres de l’équipe</strong><p>Un employé ne peut appartenir qu’à une seule équipe.</p>{employees.map(employee => <label className="member-option" key={employee.id}><input type="checkbox" checked={teamForm.memberIds.includes(employee.id)} onChange={event => setTeamForm({ ...teamForm, memberIds: event.target.checked ? [...teamForm.memberIds, employee.id] : teamForm.memberIds.filter(id => id !== employee.id) })} /><span className="avatar avatar-2">{initials(employee)}</span><span><strong>{employee.firstName} {employee.lastName}</strong><small>{employee.position}{teams.some(team => team.members.some(member => member.id === employee.id) && team.id !== editingTeam?.id) ? ' · sera transféré(e)' : ''}</small></span></label>)}{employees.length === 0 && <div className="team-empty">Ajoutez d’abord des employés à l’annuaire.</div>}</div><ModalActions onCancel={() => setTeamModal(false)} submit={editingTeam ? 'Enregistrer' : 'Créer l’équipe'} /></form></div>}
    {leaveModal && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setLeaveModal(false) }}><form className="employee-modal" onSubmit={createLeave}><ModalHeading eyebrow="ABSENCES" title="Nouvelle demande de congé" onClose={() => setLeaveModal(false)} /><div className="form-grid"><label className="full-field">Employé<select required value={leaveForm.employeeId} onChange={event => setLeaveForm({ ...leaveForm, employeeId: event.target.value })}><option value="">Sélectionner un employé</option>{employees.map(employee => <option value={employee.id} key={employee.id}>{employee.firstName} {employee.lastName} — {employee.department}</option>)}</select></label><label>Date de début<input required type="date" value={leaveForm.startDate} onChange={event => setLeaveForm({ ...leaveForm, startDate: event.target.value })} /></label><label>Date de fin<input required type="date" min={leaveForm.startDate} value={leaveForm.endDate} onChange={event => setLeaveForm({ ...leaveForm, endDate: event.target.value })} /></label><label className="full-field">Motif<textarea required maxLength={500} value={leaveForm.reason} onChange={event => setLeaveForm({ ...leaveForm, reason: event.target.value })} placeholder="Précisez le motif de l’absence" /></label></div><ModalActions onCancel={() => setLeaveModal(false)} submit="Envoyer la demande" /></form></div>}
    {notice && <div className="toast">✓ &nbsp; {notice}</div>}
    {error && (employeeModal || teamModal || leaveModal) && <div role="alert" className="toast error-toast" style={{ background: '#a94442' }}>{error}</div>}
  </div>
}

function LoginScreen({ onAuthenticated }: { onAuthenticated: (session: { username: string }) => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const response = await fetch(`${API}/auth/login`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password, rememberMe }) })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.title ?? 'La connexion a échoué.')
      onAuthenticated(body as { username: string })
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'La connexion a échoué.') }
    finally { setBusy(false) }
  }

  return <main className="login-screen"><div className="login-glow login-glow-one"/><div className="login-glow login-glow-two"/><div className="login-layout"><section className="login-welcome"><div className="welcome-orb orb-one"/><div className="welcome-orb orb-two"/><div className="welcome-orb orb-three"/><div className="welcome-content"><div className="welcome-brand"><span className="brand-mark">r</span> RADIUS</div><span className="welcome-overline">PEOPLE PLATFORM</span><h1>Bienvenue chez vous.</h1><p>Une équipe alignée, une organisation qui avance. Retrouvez votre espace de travail en toute simplicité.</p><div className="welcome-decoration"><span/><span/><span/></div></div><div className="welcome-foot">L’espace de travail de votre équipe</div></section><section className="login-card"><div className="login-card-top"><span className="login-symbol">r</span><span className="login-secure">ACCÈS ADMINISTRATEUR</span></div><div className="login-copy"><span className="eyebrow">RAVI DE VOUS REVOIR</span><h2>Connexion</h2><p>Connectez-vous pour accéder à votre espace RADIUS.</p></div><form onSubmit={submit} className="login-form"><label>Identifiant administrateur<span className="login-input-wrap"><span aria-hidden="true">✉</span><input required autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} placeholder="Votre identifiant" /></span></label><label>Mot de passe<span className="login-input-wrap"><span aria-hidden="true">⌑</span><input required type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Votre mot de passe" /></span></label><div className="login-options"><label className="remember-control"><input type="checkbox" checked={rememberMe} onChange={event => setRememberMe(event.target.checked)} /> <span>Se souvenir de moi</span></label><span>Accès sécurisé</span></div>{error && <div className="login-error" role="alert">{error}</div>}<button type="submit" className="login-submit" disabled={busy}>{busy ? 'Connexion…' : <><span>↪</span> Se connecter</>}</button></form><p className="login-bottom">Réservé aux administrateurs autorisés</p></section></div><div className="login-copyright">© 2025 RADIUS <span>Confidentiel · Espace administrateur</span></div></main>
}

function Overview({ dashboard, onNavigate }: { dashboard: Dashboard | null; onNavigate: (page: Page) => void }) {
  const cards = [
    { label: 'EFFECTIF TOTAL', value: dashboard?.totalEmployees ?? '—', detail: `${dashboard?.activeEmployees ?? 0} employés actifs`, icon: '♙', tone: 'purple' },
    { label: 'ÉQUIPES', value: dashboard?.totalTeams ?? '—', detail: 'équipes constituées', icon: '▤', tone: 'blue' },
    { label: 'EN CONGÉ AUJOURD’HUI', value: dashboard?.employeesOnLeaveToday ?? '—', detail: 'absences approuvées', icon: '◷', tone: 'orange' },
    { label: 'DEMANDES EN ATTENTE', value: dashboard?.pendingLeaveRequests ?? '—', detail: 'à examiner', icon: '◉', tone: 'green' },
  ]
  const maxDepartment = Math.max(1, ...(dashboard?.departments.map(item => item.count) ?? []))
  return <section><div className="heading-row"><div><div className="eyebrow">VOTRE ESPACE</div><h1>Vue d’ensemble</h1><p className="subtitle">Les dernières informations sur votre organisation.</p></div><button className="primary-button" onClick={() => onNavigate('employees')}>Voir l’annuaire <span>→</span></button></div><div className="stats-grid overview-stats">{cards.map(card => <article className="stat-card" key={card.label}><div className="stat-top"><span className={`stat-icon ${card.tone}`}>{card.icon}</span><span className="stat-caption">{card.label}</span></div><strong>{card.value}</strong><span className="stat-description">{card.detail}</span></article>)}</div><div className="overview-grid"><section className="directory overview-panel"><div className="directory-heading"><div><h2>Effectif par département</h2><p>Répartition des employés</p></div><button className="text-button" onClick={() => onNavigate('employees')}>Annuaire →</button></div><div className="department-chart">{dashboard?.departments.length ? dashboard.departments.map((item, index) => <div className="chart-row" key={item.department}><div className="chart-label"><span>{item.department}</span><strong>{item.count}</strong></div><div className="chart-track"><span className={`chart-bar dept-bar-${index % 5}`} style={{ width: `${Math.max(5, item.count / maxDepartment * 100)}%` }} /></div></div>) : <Empty title="Pas encore de statistiques" body="Les données apparaîtront avec vos employés." />}</div></section><section className="directory overview-panel"><div className="directory-heading"><div><h2>Dernières arrivées</h2><p>Les nouveaux membres de l’équipe</p></div></div><div className="recent-list">{dashboard?.recentEmployees.map((employee, index) => <div className="recent-person" key={employee.id}><span className={`avatar avatar-${index % 5}`}>{initials(employee)}</span><span className="recent-name"><strong>{employee.firstName} {employee.lastName}</strong><small>{employee.position} · {employee.department}</small></span><small className="recent-date">{dateLabel(employee.hireDate)}</small></div>)}{!dashboard?.recentEmployees.length && <Empty title="Aucun employé" body="Les nouvelles arrivées s’afficheront ici." />}</div></section><section className="directory overview-panel overview-wide"><div className="directory-heading"><div><h2>Absences à venir</h2><p>Demandes approuvées et en attente</p></div><button className="text-button" onClick={() => onNavigate('leaves')}>Gérer les congés →</button></div><div className="upcoming-list">{dashboard?.upcomingLeaves.map(leave => <div className="upcoming-row" key={leave.id}><span className="avatar avatar-3">{leave.employeeName.split(' ').map(word => word[0]).slice(0, 2).join('')}</span><strong>{leave.employeeName}</strong><span>{dateLabel(leave.startDate)} – {dateLabel(leave.endDate)}</span><StatusPill status={leave.status} /></div>)}{!dashboard?.upcomingLeaves.length && <Empty title="Aucune absence prévue" body="Les absences apparaîtront dans cette section." />}</div></section></div></section>
}

function EmployeeTable({ employees, onEdit, onDelete }: { employees: Employee[]; onEdit: (employee: Employee) => void; onDelete: (employee: Employee) => void }) {
  return <div className="table-wrap"><table><thead><tr><th>EMPLOYÉ</th><th>DÉPARTEMENT</th><th>POSTE</th><th>DATE D’ARRIVÉE</th><th>STATUT</th><th /></tr></thead><tbody>{employees.map((employee, index) => <tr key={employee.id}><td><div className="employee-cell"><span className={`avatar avatar-${index % 5}`}>{initials(employee)}</span><span><strong>{employee.firstName} {employee.lastName}</strong><small>{employee.email}</small></span></div></td><td>{employee.department}</td><td className="position-cell">{employee.position}</td><td className="date-cell">{dateLabel(employee.hireDate)}</td><td><StatusPill status={employee.status} /></td><td><div className="row-actions"><button title="Modifier" onClick={() => onEdit(employee)}>✎</button><button title="Supprimer" onClick={() => onDelete(employee)}>⌫</button></div></td></tr>)}</tbody></table>{employees.length === 0 && <Empty title="Aucun employé trouvé" body="Ajoutez un employé pour commencer." />}</div>
}

function LeaveTable({ leaves, onUpdate, onDelete }: { leaves: Leave[]; onUpdate: (leave: Leave, status: 'Approuvée' | 'Refusée') => void; onDelete: (leave: Leave) => void }) {
  return <div className="table-wrap"><table><thead><tr><th>EMPLOYÉ</th><th>PÉRIODE</th><th>MOTIF</th><th>STATUT</th><th>ACTIONS</th></tr></thead><tbody>{leaves.map(leave => <tr key={leave.id}><td><div className="employee-cell"><span className="avatar avatar-2">{initials(leave.employee)}</span><span><strong>{leave.employee.firstName} {leave.employee.lastName}</strong><small>{leave.employee.department} · {leave.employee.position}</small></span></div></td><td>{dateLabel(leave.startDate)} – {dateLabel(leave.endDate)}</td><td className="reason-cell">{leave.reason}</td><td><StatusPill status={leave.status} /></td><td>{leave.status === 'En attente' ? <div className="leave-actions"><button className="approve-button" onClick={() => onUpdate(leave, 'Approuvée')}>Approuver</button><button className="reject-button" onClick={() => onUpdate(leave, 'Refusée')}>Refuser</button><button className="remove-button" title="Annuler" onClick={() => onDelete(leave)}>×</button></div> : <span className="date-cell">Traitée</span>}</td></tr>)}</tbody></table>{leaves.length === 0 && <Empty title="Aucune demande de congé" body="Les nouvelles demandes apparaîtront ici." />}</div>
}

function LeaveSummary({ leaves }: { leaves: Leave[] }) {
  const pending = leaves.filter(leave => leave.status === 'En attente').length
  const approved = leaves.filter(leave => leave.status === 'Approuvée').length
  const refused = leaves.filter(leave => leave.status === 'Refusée').length
  return <div className="leave-summary"><div><span className="summary-dot pending-dot" /><span>En attente</span><strong>{pending}</strong></div><div><span className="summary-dot approved-dot" /><span>Approuvées</span><strong>{approved}</strong></div><div><span className="summary-dot refused-dot" /><span>Refusées</span><strong>{refused}</strong></div></div>
}

function StatusPill({ status }: { status: string }) {
  const key = status === 'Actif' || status === 'Approuvée' ? 'active' : status === 'Congé' || status === 'En attente' ? 'leave' : 'inactive'
  return <span className={`status status-${key}`}><i />{status}</span>
}

function Empty({ title, body, action, onAction }: { title: string; body: string; action?: string; onAction?: () => void }) {
  return <div className="empty-state"><span>⌕</span><strong>{title}</strong><p>{body}</p>{action && onAction && <button className="primary-button empty-action" onClick={onAction}>{action}</button>}</div>
}

function ModalHeading({ eyebrow, title, onClose }: { eyebrow: string; title: string; onClose: () => void }) {
  return <div className="modal-heading"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2></div><button type="button" className="close-button" onClick={onClose}>×</button></div>
}

function ModalActions({ onCancel, submit }: { onCancel: () => void; submit: string }) {
  return <div className="modal-actions"><button type="button" className="cancel-button" onClick={onCancel}>Annuler</button><button className="primary-button" type="submit">{submit}</button></div>
}

export default App
