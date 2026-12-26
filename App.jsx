const { useState, useEffect, useCallback } = React;

function App() {
  const [lang, setLang] = useState("sv");
  const [active, setActive] = useState("top");
  const [menuOpen, setMenuOpen] = useState(false);

  const scrollTo = useCallback((id) => {
    setMenuOpen(false);
    const el = document.getElementById(id);
    if (!el) return;
    const mobileOffset = window.innerWidth <= 720 ? 64 : 0;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - mobileOffset, behavior: "smooth" });
  }, []);

  const openSchedule = useCallback(() => {
    setMenuOpen(false);
    window.open("https://cal.eu/sandstream/quick-chat", "_blank", "noopener,noreferrer");
  }, []);

  // Screen readers and translators read the language from <html>, not from the text.
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  // The browser jumps to /#contact in the prerendered page. React then replaces that page,
  // so the jump has to be made again on the new one.
  useEffect(() => {
    const target = window.location.hash && document.getElementById(window.location.hash.slice(1));
    if (target) target.scrollIntoView({ behavior: "instant" });
  }, []);

  useEffect(() => {
    if (!menuOpen) return undefined;
    // The menu's button exists only up to 720px, so a wider window must close the menu.
    const wide = window.matchMedia("(min-width: 721px)");
    const close = () => setMenuOpen(false);
    const onKey = (e) => { if (e.key === "Escape") close(); };
    document.body.style.overflow = "hidden";
    wide.addEventListener("change", close);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      wide.removeEventListener("change", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    const ids = ["top", "about", "work", "music", "roles", "contact"];
    const onScroll = () => {
      const threshold = window.scrollY + window.innerHeight * 0.15;
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= threshold) current = id;
      }
      // In a tall window the last section never reaches the threshold.
      const atEnd = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      if (atEnd) current = ids[ids.length - 1];
      setActive(current);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="page">
      <Header lang={lang} setLang={setLang} active={active === "top" ? "" : active} onNav={scrollTo} />
      <MobileBar
        lang={lang} setLang={setLang}
        menuOpen={menuOpen} onToggle={() => setMenuOpen(o => !o)}
        onWordmark={() => scrollTo("top")}
      />
      <MobileNavOverlay lang={lang} active={active === "top" ? "" : active} onNav={scrollTo} menuOpen={menuOpen} />
      <main className="main">
        <Hero lang={lang} onSchedule={openSchedule} />
        <About lang={lang} />
        <Cases lang={lang} />
        <Music lang={lang} />
        <Roles lang={lang} />
        <Contact lang={lang} onSchedule={openSchedule} />
      </main>
      <FloatingPill lang={lang} onClick={openSchedule} active={active} menuOpen={menuOpen} />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
