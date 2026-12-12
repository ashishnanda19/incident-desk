import { NavLink, Outlet } from 'react-router-dom';
import { useAuthor } from '../context/AuthorContext';

export default function Layout() {
  const { author, setAuthor } = useAuthor();

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-inner">
          <NavLink to="/" className="brand" end>
            <span className="brand-mark" aria-hidden="true">
              !
            </span>
            Incident Desk
          </NavLink>
          <nav className="main-nav" aria-label="Main">
            <NavLink to="/" end>
              Dashboard
            </NavLink>
            <NavLink to="/incidents" end>
              Incidents
            </NavLink>
          </nav>
          <label className="author-input">
            <span>Your name</span>
            <input
              value={author}
              onChange={(event) => setAuthor(event.target.value)}
              placeholder="e.g. ana"
              maxLength={60}
            />
          </label>
          <NavLink to="/incidents/new" className="button button-primary">
            Report incident
          </NavLink>
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
