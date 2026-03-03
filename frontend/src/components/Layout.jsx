import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useEffect, useRef } from "react";
import toast from "react-hot-toast";
import client from "../api/client.js";
import gsap from "gsap";
import LightPillar from "./LightPillar.jsx";

const Layout = ({ children }) => {
  const { auth, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const headerRef = useRef(null);
  const navRef = useRef(null);
  const footerRef = useRef(null);
  const isStudent = auth?.user?.role === "student";

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  useEffect(() => {
    if (!auth?.token || !auth?.user?.id) return undefined;

    const key = `lms_seen_notifications_${auth.user.id}`;
    const seenIds = new Set(JSON.parse(localStorage.getItem(key) || "[]"));
    let isMounted = true;

    const checkNotifications = async (silent = false) => {
      try {
        const { data } = await client.get("/notifications/me");
        if (!isMounted) return;

        const newOnes = data.filter((item) => !seenIds.has(item._id));
        if (!silent) {
          newOnes.slice(0, 3).forEach((item) => {
            toast(`${item.title}: ${item.message}`);
          });
        }

        data.forEach((item) => seenIds.add(item._id));
        localStorage.setItem(key, JSON.stringify(Array.from(seenIds).slice(-500)));
      } catch {
        // Ignore polling errors to avoid noisy UI
      }
    };

    checkNotifications(true);
    const interval = setInterval(() => checkNotifications(false), 5000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [auth?.token, auth?.user?.id]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (headerRef.current) {
        gsap.fromTo(
          headerRef.current,
          { y: -18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.8, ease: "power3.out" }
        );
      }

      if (navRef.current) {
        gsap.fromTo(
          navRef.current.children,
          { y: 10, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6, stagger: 0.05, ease: "power2.out", delay: 0.1 }
        );
      }

      if (footerRef.current) {
        gsap.fromTo(
          footerRef.current,
          { y: 16, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.7, ease: "power3.out", delay: 0.2 }
        );
      }

    });

    return () => ctx.revert();
  }, []);

  return (
    <div className={`app-shell ${auth?.token && isStudent ? "student-circles-theme" : ""}`}>
      {auth?.token && isStudent ? (
        <div className="student-circles-bg" aria-hidden="true">
          <div className="context">
            <h1 />
          </div>
          <div className="area">
            <ul className="circles">
              <li />
              <li />
              <li />
              <li />
              <li />
              <li />
              <li />
              <li />
              <li />
              <li />
            </ul>
          </div>
        </div>
      ) : (
        <div className="global-light-bg" aria-hidden="true">
          <LightPillar
            topColor="#5227FF"
            bottomColor="#FF9FFC"
            intensity={1}
            rotationSpeed={0.3}
            glowAmount={0.002}
            pillarWidth={3}
            pillarHeight={0.4}
            noiseIntensity={0.5}
            pillarRotation={25}
            interactive={false}
            mixBlendMode="screen"
            quality="high"
          />
        </div>
      )}
      <header className="topbar" ref={headerRef}>
        <h1>LMS Academic Monitoring</h1>
        <div className="topbar-actions">
          {auth?.user && (
            <>
              <span>{auth.user.name} ({auth.user.role})</span>
              <button onClick={handleLogout}>Logout</button>
            </>
          )}
        </div>
      </header>
      <nav className="nav" ref={navRef}>
        <Link to="/" className="nav-link">
          <span className="nav-icon">🏠</span>
          <span>Home</span>
        </Link>
        <Link to="/courses" className="nav-link">
          <span className="nav-icon">📚</span>
          <span>Courses</span>
        </Link>
        <Link to="/assessments" className="nav-link">
          <span className="nav-icon">📝</span>
          <span>Assessments</span>
        </Link>
        <Link to="/notifications" className="nav-link">
          <span className="nav-icon">🔔</span>
          <span>Notifications</span>
        </Link>
        {auth?.user?.role === "student" && (
          <Link to="/student-progress" className="nav-link">
            <span className="nav-icon">📈</span>
            <span>My Progress</span>
          </Link>
        )}
        {(auth?.user?.role === "teacher" || auth?.user?.role === "instructor") && (
          <Link to="/admin-reports" className="nav-link">
            <span className="nav-icon">📊</span>
            <span>Reports</span>
          </Link>
        )}
      </nav>
      {auth?.token && (
        <section className="promo">
          <div className="promo-content">
            <p className="promo-eyebrow">Your learning home</p>
            <h2>Discover courses, track progress, and stay ahead.</h2>
            <p className="promo-subtitle">
              A vibrant workspace inspired by modern learning platforms. Explore new content, deadlines,
              and performance insights in one place.
            </p>
            <div className="promo-tags">
              <span>New Courses</span>
              <span>Weekly Insights</span>
              <span>Live Alerts</span>
            </div>
          </div>
          <div className="promo-media">
            <img
              src="https://images.unsplash.com/photo-1501504905252-473c47e087f8?auto=format&fit=crop&w=900&q=80"
              alt="Learning inspiration"
              loading="lazy"
            />
          </div>
        </section>
      )}
      <main className="main">{children}</main>
      {location.pathname !== "/login" && location.pathname !== "/register" && (
      <footer className="footer" ref={footerRef}>
        <div className="footer-brand">
          <h3>LearnSphere LMS</h3>
          <p>Build skills faster with guided courses, real-time alerts, and progress insights.</p>
        </div>
        <div className="footer-links">
          <div>
            <h4>Platform</h4>
            <Link to="/courses">Course Catalog</Link>
            {isStudent ? (
              <>
                <Link to="/student-progress">My Progress</Link>
                <Link to="/courses">About Us</Link>
              </>
            ) : (
              <>
                <Link to="/courses">About Us</Link>
              </>
            )}
          </div>
        </div>
        <div className="footer-badge">
          <span>⭐ Rated 4.8</span>
          <span>🚀 120K Learners</span>
        </div>
      </footer>
      )}
    </div>
  );
};

export default Layout;


