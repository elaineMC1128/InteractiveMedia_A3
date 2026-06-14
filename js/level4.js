/* ============================================================
   level4.js — Memory Loss / 记忆衰退

   Scene: A horizontal timeline with four anchors (Childhood,
   Wedding, Career, Recent). Four memory cards are scattered
   on the right — each must be dragged to its correct anchor.

   Visual design rationale:
   Cards representing distant memories are rendered clearly —
   sharp text, full opacity, warm colour. Cards for recent
   memories are progressively blurred, desaturated, and faded.
   This reflects the clinical reality of Alzheimer's memory
   loss: remote memories persist while recent ones dissolve.
   The user must work hardest to place the recent cards,
   whose labels are barely legible — mirroring the patient's
   own struggle to grasp what just happened.

   Drag rationale:
   Placing a memory on a timeline is an act of anchoring —
   trying to fix something in time before it disappears.
   The physical gesture of dragging and placing a fragile,
   faded card carries emotional weight that a click cannot.
============================================================ */

(function () {
    'use strict';

    /* ── MEMORY CARDS ──
       blur:    CSS blur in px  (0 = sharp, 4 = almost illegible)
       opacity: card opacity    (1 = vivid,  0.45 = nearly gone)
       sepia:   desaturation    (0 = colour, 1 = grey)
    */
    const CARDS = [
        {
            id:      'childhood',
            label:   'First day\nof school',
            era:     'Childhood',
            year:    '1952',
            blur:    0,
            opacity: 1,
            sepia:   0,
            initX:   62,  initY: 18,   // % in scene
        },
        {
            id:      'wedding',
            label:   'Our\nwedding day',
            era:     'Wedding',
            year:    '1971',
            blur:    0.5,
            opacity: 0.88,
            sepia:   0.1,
            initX:   80,  initY: 38,
        },
        {
            id:      'career',
            label:   'Retirement\nparty',
            era:     'Career',
            year:    '1995',
            blur:    2,
            opacity: 0.65,
            sepia:   0.5,
            initX:   65,  initY: 58,
        },
        {
            id:      'recent',
            label:   'This\nmorning',
            era:     'Recent',
            year:    '2024',
            blur:    4,
            opacity: 0.42,
            sepia:   1,
            initX:   80,  initY: 72,
        },
    ];

    /* ── TIMELINE ANCHORS ──
       Horizontal positions (% of scene width) for each era.
    */
    const ANCHORS = [
        { id: 'childhood', label: 'Childhood', x: 10 },
        { id: 'wedding',   label: 'Wedding',   x: 36 },
        { id: 'career',    label: 'Career',    x: 62 },
        { id: 'recent',    label: 'Recent',    x: 88 },
    ];

    // Timeline vertical position (% from top of scene)
    const TIMELINE_Y = 50;

    let placedCount = 0;
    const TOTAL     = CARDS.length;

    function initLevel4() {
        const area = document.getElementById('interaction-4');
        if (!area) return;

        area.innerHTML = `<div class="l4-scene" id="l4-scene"></div>`;
        injectStyles();

        const scene = document.getElementById('l4-scene');

        buildTimeline(scene);
        buildCards(scene);
    }

    /* ── TIMELINE ──
       A horizontal line with anchor dots and labels.
       Left side = distant past (clearer).
       Right side = recent (faded, matching the cards).
    */
    function buildTimeline(scene) {
        const rail = document.createElement('div');
        rail.className = 'l4-rail';
        rail.style.top = TIMELINE_Y + '%';
        scene.appendChild(rail);

        // Gradient overlay on the rail: clear on left, faded on right
        const railFade = document.createElement('div');
        railFade.className = 'l4-rail-fade';
        railFade.style.top = TIMELINE_Y + '%';
        scene.appendChild(railFade);

        ANCHORS.forEach(function (anchor) {
            // Anchor dot
            const dot = document.createElement('div');
            dot.className = 'l4-anchor-dot';
            dot.id        = 'l4-anchor-dot-' + anchor.id;
            dot.style.left = anchor.x + '%';
            dot.style.top  = TIMELINE_Y + '%';
            scene.appendChild(dot);

            // Anchor label (below dot)
            const label = document.createElement('div');
            label.className = 'l4-anchor-label';
            label.textContent = anchor.label;
            label.style.left = anchor.x + '%';
            label.style.top  = (TIMELINE_Y + 5) + '%';
            // Recent label is faded to match
            if (anchor.id === 'recent')  label.style.opacity = '0.45';
            if (anchor.id === 'career')  label.style.opacity = '0.65';
            scene.appendChild(label);

            // Drop zone (invisible, around the anchor dot)
            const zone = document.createElement('div');
            zone.className      = 'l4-drop-zone';
            zone.id             = 'l4-zone-' + anchor.id;
            zone.dataset.accepts = anchor.id;
            zone.style.left     = anchor.x + '%';
            zone.style.top      = TIMELINE_Y + '%';
            scene.appendChild(zone);
        });
    }

    /* ── MEMORY CARDS ──
       Each card is absolutely positioned in the right half
       of the scene. Visual degradation (blur, opacity, sepia)
       is applied via inline CSS filter.
    */
    function buildCards(scene) {
        CARDS.forEach(function (card) {
            const el = document.createElement('div');
            el.className  = 'l4-card';
            el.id         = 'l4-card-' + card.id;
            el.dataset.id = card.id;
            el.style.left = card.initX + '%';
            el.style.top  = card.initY + '%';

            // Visual degradation: distant = vivid, recent = faded
            el.style.filter  = buildFilter(card);
            el.style.opacity = card.opacity;

            el.innerHTML = `
        <p class="l4-card-year">${card.year}</p>
        <p class="l4-card-label">${card.label.replace('\n', '<br>')}</p>
      `;

            scene.appendChild(el);
            attachDrag(el, card);
        });
    }

    function buildFilter(card) {
        var parts = [];
        if (card.blur  > 0) parts.push('blur('  + card.blur  + 'px)');
        if (card.sepia > 0) parts.push('sepia(' + card.sepia + ')');
        return parts.length ? parts.join(' ') : 'none';
    }

    /* ── DRAG LOGIC ──
       Each card can be dragged anywhere on the scene.
       On release, check overlap with the matching anchor zone.

       Correct:  card snaps to anchor, blur clears, opacity rises —
                 the memory sharpens as it finds its place.
                 A connecting line draws from the card to the timeline.

       Wrong:    card springs back. No penalty.
                 Design rationale: placing a memory imprecisely
                 and trying again mirrors the patient's own
                 halting, uncertain retrieval process.
    */
    function attachDrag(el, cardDef) {
        let isDragging = false;
        let offsetX    = 0, offsetY = 0;
        let locked     = false;

        function onStart(clientX, clientY) {
            if (locked) return;
            isDragging = true;
            el.classList.add('l4-card-dragging');
            const r = el.getBoundingClientRect();
            offsetX = clientX - (r.left + r.width  / 2);
            offsetY = clientY - (r.top  + r.height / 2);
            el.style.zIndex = 50;
            highlightZone(cardDef.id, true);
        }

        function onMove(clientX, clientY) {
            if (!isDragging) return;
            const scene = document.getElementById('l4-scene');
            const sr    = scene.getBoundingClientRect();
            el.style.left = ((clientX - offsetX - sr.left) / sr.width)  * 100 + '%';
            el.style.top  = ((clientY - offsetY - sr.top)  / sr.height) * 100 + '%';
        }

        function onEnd() {
            if (!isDragging) return;
            isDragging = false;
            el.classList.remove('l4-card-dragging');
            el.style.zIndex = 10;
            highlightZone(cardDef.id, false);

            const zone   = document.getElementById('l4-zone-' + cardDef.id);
            const elRect = el.getBoundingClientRect();
            const zRect  = zone.getBoundingClientRect();

            if (window.isOverlapping(elRect, zRect, 0.3)) {
                // ── CORRECT ──
                locked = true;

                // Snap to anchor position
                const anchor = ANCHORS.find(function (a) { return a.id === cardDef.id; });
                el.style.transition = 'left 0.35s ease, top 0.35s ease, filter 0.8s ease, opacity 0.8s ease';
                el.style.left    = anchor.x + '%';
                el.style.top     = (TIMELINE_Y - 22) + '%';

                // Memory sharpens as it finds its place on the timeline
                el.style.filter  = 'none';
                el.style.opacity = '1';

                // Mark anchor dot as filled
                const dot = document.getElementById('l4-anchor-dot-' + cardDef.id);
                if (dot) {
                    dot.classList.add('l4-anchor-filled');
                    setTimeout(function () { dot.classList.add('l4-anchor-pulse'); }, 100);
                }

                setTimeout(function () { el.style.transition = ''; }, 900);

                placedCount++;
                if (placedCount >= TOTAL) {
                    setTimeout(function () { window.completeLevel(4); }, 900);
                }

            } else {
                // Spring back
                el.style.transition = 'left 0.4s cubic-bezier(0.25,0.46,0.45,0.94), top 0.4s cubic-bezier(0.25,0.46,0.45,0.94)';
                el.style.left = cardDef.initX + '%';
                el.style.top  = cardDef.initY + '%';
                setTimeout(function () { el.style.transition = ''; }, 420);
            }
        }

        el.addEventListener('mousedown', function (e) {
            onStart(e.clientX, e.clientY); e.preventDefault();
        });
        document.addEventListener('mousemove', function (e) {
            if (isDragging) onMove(e.clientX, e.clientY);
        });
        document.addEventListener('mouseup', function () {
            if (isDragging) onEnd();
        });

        el.addEventListener('touchstart', function (e) {
            onStart(e.touches[0].clientX, e.touches[0].clientY);
        }, { passive: true });
        el.addEventListener('touchmove', function (e) {
            if (isDragging) { onMove(e.touches[0].clientX, e.touches[0].clientY); e.preventDefault(); }
        }, { passive: false });
        el.addEventListener('touchend', function () {
            if (isDragging) onEnd();
        });
    }

    function highlightZone(id, active) {
        const z = document.getElementById('l4-zone-' + id);
        if (z) z.classList.toggle('l4-zone-active', active);
    }

    /* ── STYLES ── */
    function injectStyles() {
        if (document.getElementById('l4-styles')) return;
        const s = document.createElement('style');
        s.id = 'l4-styles';
        s.textContent = `

      .l4-scene {
        position: relative;
        width: 100%;
        height: 100%;
        overflow: hidden;
      }

      /* ── TIMELINE RAIL ── */
      .l4-rail {
        position: absolute;
        left: 5%;
        right: 5%;
        height: 1px;
        background: linear-gradient(to right, var(--border) 0%, rgba(200,191,181,0.3) 100%);
        transform: translateY(-50%);
        z-index: 1;
      }

      /* Extra fade layer on the right end of the rail */
      .l4-rail-fade {
        position: absolute;
        right: 5%;
        width: 30%;
        height: 1px;
        background: linear-gradient(to right, transparent, rgba(245,241,235,0.7));
        transform: translateY(-50%);
        z-index: 2;
        pointer-events: none;
      }

      /* Anchor dots on the timeline */
      .l4-anchor-dot {
        position: absolute;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        border: 1.5px solid var(--border);
        background: var(--bg);
        transform: translate(-50%, -50%);
        z-index: 4;
        transition: background 0.5s ease, border-color 0.5s ease, box-shadow 0.3s ease;
      }

      .l4-anchor-dot.l4-anchor-filled {
        background: var(--correct);
        border-color: var(--correct);
        box-shadow: 0 0 0 3px rgba(110,155,123,0.2);
      }

      .l4-anchor-dot.l4-anchor-pulse {
        animation: l4-pulse 0.7s ease-out;
      }

      @keyframes l4-pulse {
        0%   { box-shadow: 0 0 0 0   rgba(110,155,123,0.5); }
        70%  { box-shadow: 0 0 0 10px rgba(110,155,123,0);   }
        100% { box-shadow: 0 0 0 0   rgba(110,155,123,0);   }
      }

      /* Anchor labels */
      .l4-anchor-label {
        position: absolute;
        transform: translateX(-50%);
        font-family: var(--font-sans);
        font-size: 9px;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: var(--text-muted);
        white-space: nowrap;
        z-index: 3;
        pointer-events: none;
      }

      /* Drop zones around each anchor */
      .l4-drop-zone {
        position: absolute;
        width: 14%;
        height: 44%;
        transform: translate(-50%, -50%);
        border-radius: 6px;
        pointer-events: none;
        z-index: 3;
        transition: background 0.2s ease, box-shadow 0.2s ease;
      }

      .l4-drop-zone.l4-zone-active {
        background: rgba(139,111,99,0.06);
        box-shadow: 0 0 0 1.5px rgba(139,111,99,0.35);
      }

      /* ── MEMORY CARDS ── */
      .l4-card {
        position: absolute;
        transform: translate(-50%, -50%);
        width: 13%;
        min-width: 80px;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 4px;
        padding: 10px 12px;
        cursor: grab;
        user-select: none;
        z-index: 10;
        transition: box-shadow 0.15s ease;
      }

      .l4-card:hover {
        box-shadow: 0 4px 14px rgba(0,0,0,0.1);
      }

      .l4-card.l4-card-dragging {
        cursor: grabbing;
        box-shadow: 0 8px 24px rgba(0,0,0,0.14);
        z-index: 50;
      }

      .l4-card-year {
        font-family: var(--font-sans);
        font-size: 9px;
        letter-spacing: 0.1em;
        color: var(--accent);
        margin-bottom: 5px;
        pointer-events: none;
      }

      .l4-card-label {
        font-family: var(--font-serif);
        font-size: 12px;
        line-height: 1.55;
        color: var(--text);
        font-style: italic;
        pointer-events: none;
      }

    `;
        document.head.appendChild(s);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initLevel4);
    } else {
        initLevel4();
    }

})();