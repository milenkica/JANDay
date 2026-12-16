import './style.css'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <div class="app-shell">
    <header class="topbar">
      <a class="brand" href="./" aria-label="JANDay home">
        <span class="brand-mark" aria-hidden="true">J</span>
        <span>JANDay</span>
      </a>
      <span class="topbar-label">Your personal day planner</span>
    </header>

    <main class="main-content">
      <div class="eyebrow"><span class="eyebrow-dot"></span> A fresh start</div>
      <h1>Make room for<br /><span>what matters.</span></h1>
      <p class="intro">
        A calmer place for your routines, habits, and work. Your personal
        daily space is taking shape.
      </p>

      <section class="workspace-card" aria-labelledby="workspace-title">
        <div class="card-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M7 3.75v2.5m10-2.5v2.5M4.75 9h14.5M6.5 5.25h11A2.25 2.25 0 0 1 19.75 7.5v10A2.25 2.25 0 0 1 17.5 19.75h-11A2.25 2.25 0 0 1 4.25 17.5v-10A2.25 2.25 0 0 1 6.5 5.25Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="m9 14 2 2 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <div>
          <h2 id="workspace-title">Your day, in one place</h2>
          <p>The JANDay workspace is ready to grow with you.</p>
        </div>
        <span class="card-sparkle" aria-hidden="true">✳</span>
      </section>

      <footer class="page-footer">
        <span>Built for your everyday</span>
        <span class="footer-separator" aria-hidden="true">·</span>
        <span>JANDay</span>
      </footer>
    </main>

    <div class="ambient ambient-one" aria-hidden="true"></div>
    <div class="ambient ambient-two" aria-hidden="true"></div>
  </div>
`
