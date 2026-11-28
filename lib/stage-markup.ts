// The draw screen markup, moved from the single-file version. public/stage.js drives it.
export const STAGE_MARKUP = `<div class="wrap">
  <header>
    <div>
      <a class="back-link" href="/">&larr; All draws</a>
      <div class="eyebrow" id="batchTitle"></div>
      <h1 id="drawTitle"></h1>
      <div class="sub" id="sub"></div>
    </div>
    <div class="hbtns">
      <button id="presentBtn" type="button" title="Hide extras for the projector (Esc to exit)"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v12H3z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 16v4M8 20h8" stroke="currentColor" stroke-width="2"/></svg><span class="lbl">Present</span></button>
      <button id="linkBtn" type="button" title="Copy the result link for students">Copy result link</button>
      <button id="fsBtn" type="button">Full screen</button>
      <button id="soundBtn" type="button" aria-pressed="true">Sound: on</button>
    </div>
  </header>

  <section class="stage" aria-live="polite">
    <div class="topline"><span><b id="drawn">0</b> / <span id="total">60</span> drawn</span><span id="phase">Round 1</span></div>
    <div class="slabel" id="slabel">Press Start when the class is ready</div>
    <div class="bigname" id="bigname">Who's first?</div>
    <div class="toteam" id="toteam">&nbsp;</div>
    <div class="progress"><i id="bar"></i></div>
  </section>

  <nav class="toolbar" aria-label="Draw controls">
    <div class="controls">
      <div class="grp">
        <button class="primary" id="startBtn" type="button"><svg class="ic ic-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg><svg class="ic ic-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor"/></svg><span class="lbl">Start the draw</span></button>
        <button class="primary" id="leaderBtn" type="button" hidden><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 19 4.5 8l5 4.5L12 4l2.5 8.5 5-4.5L21 19z" fill="currentColor"/></svg><span class="lbl">Pick team leaders</span></button>
        <button id="skipLeadBtn" type="button" hidden><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5l9 7-9 7zM12 5l9 7-9 7z" fill="currentColor"/></svg><span class="lbl">Reveal all leaders</span></button>
        <button class="primary" id="finalBtn" type="button" hidden><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z" fill="currentColor"/></svg><span class="lbl">All teams</span></button>
        <button id="oneBtn" type="button"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4l10 8-10 8zM17 4h3v16h-3z" fill="currentColor"/></svg><span class="lbl">Draw one</span></button>
        <button id="skipBtn" type="button"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5l9 7-9 7zM12 5l9 7-9 7z" fill="currentColor"/></svg><span class="lbl">Reveal the rest</span></button>
        <button id="imgBtn" type="button" hidden><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v14H3z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6 17l4-5 3 3 2-2 3 4z" fill="currentColor"/></svg><span class="lbl">Save as image</span></button>
        <button id="copyBtn" type="button" hidden><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 8h11v13H9z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 3h11v3H7v11H5z" fill="currentColor"/></svg><span class="lbl">Copy teams</span></button>
      </div>
      <div class="grp">
        <div class="seg" role="group" aria-label="Speed">
          <span><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a9 9 0 0 0-9 9h3a6 6 0 0 1 12 0h3a9 9 0 0 0-9-9zM11 13l5-6 1 1-4 6z" fill="currentColor"/></svg>Speed</span>
          <button type="button" data-s="1.7" aria-pressed="false">Slow</button>
          <button type="button" data-s="1" aria-pressed="true">Normal</button>
          <button type="button" data-s="0.45" aria-pressed="false">Fast</button>
          <button type="button" data-s="0.15" aria-pressed="false">Turbo</button>
        </div>
        <button id="resetBtn" type="button" title="Start a new random draw"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.6 8.5A7 7 0 1 1 5 13" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M3 3v7h7z" fill="currentColor"/></svg><span class="lbl">Reset</span></button>
      </div>
    </div>
  </nav>

  <section class="teams" id="teams"></section>

  <section class="pool">
    <h2 id="poolTitle">Waiting to be drawn</h2>
    <div class="chips" id="chips"></div>
    <div class="chips absent" id="absent" hidden></div>
  </section>
</div>
<canvas id="confetti" hidden></canvas>
<div class="final" id="final" hidden role="dialog" aria-modal="true" aria-labelledby="finalTitle">
  <div class="final-in">
    <div class="final-head">
      <div><div class="eyebrow">Final teams</div><h2 id="finalTitle"></h2></div>
      <div class="grp">
        <button id="finalImg" type="button"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v14H3z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6 17l4-5 3 3 2-2 3 4z" fill="currentColor"/></svg><span class="lbl">Save as image</span></button>
        <button id="finalClose" type="button">Close</button>
      </div>
    </div>
    <div class="final-grid" id="finalGrid"></div>
  </div>
</div>
<div class="countdown" id="countdown" hidden aria-live="assertive"><div class="cd-num" id="cdNum"></div></div>
<div class="reveal" id="reveal" hidden aria-live="assertive">
  <div class="shh" id="shh">
    <svg viewBox="0 0 160 170" aria-hidden="true">
      <circle cx="80" cy="74" r="56" fill="none" stroke="#fff" stroke-width="6"/>
      <path d="M50 64q10-9 20 0M90 64q10-9 20 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
      <ellipse cx="80" cy="102" rx="13" ry="7" fill="none" stroke="#fff" stroke-width="5"/>
      <rect x="73" y="82" width="14" height="60" rx="7" fill="#fff" stroke="#000" stroke-width="4"/>
      <rect x="60" y="126" width="44" height="36" rx="13" fill="#fff" stroke="#000" stroke-width="4"/>
      <path d="M68 140h28M68 150h28" stroke="#000" stroke-width="3" stroke-linecap="round"/>
    </svg>
    <span>Shhhhh!</span>
  </div>
  <div class="rv" id="rv" hidden>
    <div class="rv-role">Leader</div>
    <div class="rv-sub" id="rvSub"></div>
    <div class="rv-crew" id="rvCrew"></div>
  </div>
</div>
<div class="modal" id="imgModal" hidden role="dialog" aria-modal="true" aria-labelledby="imgTitle">
  <div class="box">
    <div class="row" style="justify-content:space-between"><h3 id="imgTitle">Teams image</h3><button id="closeImg" type="button">Close</button></div>
    <img id="teamImg" alt="All teams with their members and leaders">
    <div class="row">
      <button class="primary" id="dlBtn" type="button">Download image</button>
      <button id="cpImgBtn" type="button">Copy image</button>
    </div>
    <div class="hint">If the download doesn't start, right-click the image and choose "Save image as", or copy it and paste it straight into WhatsApp.</div>
  </div>
</div>
`;
