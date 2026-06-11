/* ============================================================
   main.js — FADING
   
   Responsibilities:
   1. Chapter navigation system (show/hide chapters)
   2. Page-turn drag interaction (drag upward to advance)
   3. Feedback panel reveal system
   4. Global state management
   
   Design rationale for drag-to-advance:
   A button would let users click past content too quickly.
   A drag gesture requires a deliberate physical commitment —
   mirroring the effort of engaging with difficult subject matter.
   The threshold is intentionally low (60px) so it's accessible,
   but the gesture still feels intentional.
============================================================ */

(function () {
  'use strict';

  // ── STATE ──
  // Tracks which chapter is active and which levels are complete.
  const state = {
    currentChapter: 0,
    totalChapters: 6,       // 0=intro, 1-4=levels, 5=ending
    completedLevels: new Set(),
  };

  // ── CHAPTER MANAGEMENT ──

  /**
   * Show a specific chapter by index.
   *
   * Special case — intro (0) → chapter 1:
   *   1. Intro content flies upward and fades out (0.6s)
   *   2. Chapter 1 becomes active with transparent background
   *   3. Narration overlay fades in centered (blank page feel)
   *   4. Narration rises and fades out; chapter-inner fades in
   *
   * All other transitions: standard cross-fade.
   *
   * Design rationale:
   * The upward exit of the intro text mirrors the drag gesture
   * the user just performed — the content follows the direction
   * of the hand. The blank-page pause before the narration
   * ensures the patient's words land before the scene appears.
   */
  function goToChapter(index) {
    if (index < 0 || index >= state.totalChapters) return;

    const current = document.querySelector('.chapter.active');
    const next    = document.querySelector(`.chapter[data-chapter="${index}"]`);

    if (!next || current === next) return;

    const isIntroToOne = (state.currentChapter === 0 && index === 1);

    if (isIntroToOne) {
      // ── SPECIAL TRANSITION: intro → chapter 1 ──

      // Step 1: fly intro content upward
      const introContent = document.getElementById('intro-content');
      if (introContent) {
        introContent.classList.add('intro-exit');
      }

      // Step 2: after intro exits, swap chapters silently
      setTimeout(function () {
        current.classList.add('exiting');
        current.classList.remove('active');

        // Chapter 1 starts fully transparent (no flash)
        next.style.opacity = '0';
        next.classList.add('active');
        state.currentChapter = index;
        prepareChapterStage(next);

        // Fade chapter 1 background in gently
        setTimeout(function () {
          next.style.transition = 'opacity 0.6s ease';
          next.style.opacity    = '1';
          setTimeout(function () {
            next.style.transition = '';
            next.style.opacity    = '';
          }, 650);
        }, 50);

        // Clean up intro
        setTimeout(function () {
          current.classList.remove('exiting');
        }, 400);

      }, 550);

      runChapterIntro(next, 1200, 3200);

    } else {
      // ── STANDARD TRANSITION: cross-fade ──
      if (current) {
        current.classList.add('exiting');
        current.classList.remove('active');
        setTimeout(function () {
          current.classList.remove('exiting');
        }, 400);
      }

      next.classList.add('active');
      state.currentChapter = index;
      prepareChapterStage(next);
      runChapterIntro(next, 400, 2400);
    }
  }

  function prepareChapterStage(chapterEl) {
    const overlay = chapterEl.querySelector('.narration-overlay');
    const stage = chapterEl.querySelector('.chapter-stage');

    if (overlay) {
      overlay.classList.remove('rising', 'visible');
    }

    if (stage) {
      stage.classList.remove('visible');
    }
  }

  function runChapterIntro(chapterEl, overlayDelay, revealDelay) {
    const overlay = chapterEl.querySelector('.narration-overlay');
    const stage = chapterEl.querySelector('.chapter-stage');

    if (!overlay || !stage) {
      return;
    }

    setTimeout(function () {
      overlay.classList.add('visible');
    }, overlayDelay);

    setTimeout(function () {
      overlay.classList.add('rising');
      stage.classList.add('visible');
    }, revealDelay);
  }

  /**
   * Called by individual level scripts when their task is complete.
   * Reveals the feedback panel, then shows the page-turn handle.
   */
  function completeLevel(levelNumber) {
    if (state.completedLevels.has(levelNumber)) return;
    state.completedLevels.add(levelNumber);

    const feedback = document.getElementById(`feedback-${levelNumber}`);
    const turnHandle = document.getElementById(`turn-${levelNumber}`);
    const stage = document.getElementById(`chapter-inner-${levelNumber}`);

    if (stage) {
      stage.classList.add('level-complete');
    }

    // Reveal feedback panel with animation
    if (feedback) {
      feedback.classList.remove('hidden');
      // Small delay so the removal of 'hidden' triggers the CSS transition
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          feedback.classList.add('visible');
        });
      });
    }

    // Show page-turn handle after feedback appears
    // Delay so user reads the feedback before seeing "continue"
    setTimeout(() => {
      if (turnHandle) {
        turnHandle.classList.remove('hidden');
      }
    }, 800);
  }

  // Expose completeLevel globally so level scripts can call it
  window.completeLevel = completeLevel;

  // ── PAGE-TURN DRAG INTERACTION ──
  // Each .page-turn element is a drag target.
  // User drags upward >= THRESHOLD px to advance to next chapter.

  const DRAG_THRESHOLD = 60; // px upward drag needed to trigger advance

  function initPageTurns() {
    const pageTurns = document.querySelectorAll('.page-turn');

    pageTurns.forEach(function (el) {
      let isDragging = false;
      let startY = 0;
      let currentDeltaY = 0;
      const targetChapter = parseInt(el.dataset.target, 10);

      // ── MOUSE EVENTS ──
      el.addEventListener('mousedown', function (e) {
        isDragging = true;
        startY = e.clientY;
        el.classList.add('dragging');
        e.preventDefault();
      });

      document.addEventListener('mousemove', function (e) {
        if (!isDragging) return;
        currentDeltaY = startY - e.clientY; // positive = dragging up

        // Visual feedback: handle moves up slightly as user drags
        const clampedDelta = Math.min(currentDeltaY, DRAG_THRESHOLD);
        if (clampedDelta > 0) {
          el.style.transform = `translateY(-${clampedDelta * 0.3}px)`;
        }
      });

      document.addEventListener('mouseup', function () {
        if (!isDragging) return;
        isDragging = false;
        el.classList.remove('dragging');
        el.style.transform = '';

        // If dragged far enough upward, advance to next chapter
        if (currentDeltaY >= DRAG_THRESHOLD) {
          goToChapter(targetChapter);
        }

        currentDeltaY = 0;
      });

      // ── TOUCH EVENTS (mobile support) ──
      el.addEventListener('touchstart', function (e) {
        isDragging = true;
        startY = e.touches[0].clientY;
        el.classList.add('dragging');
      }, { passive: true });

      el.addEventListener('touchmove', function (e) {
        if (!isDragging) return;
        currentDeltaY = startY - e.touches[0].clientY;
        const clampedDelta = Math.min(currentDeltaY, DRAG_THRESHOLD);
        if (clampedDelta > 0) {
          el.style.transform = `translateY(-${clampedDelta * 0.3}px)`;
        }
      }, { passive: true });

      el.addEventListener('touchend', function () {
        if (!isDragging) return;
        isDragging = false;
        el.classList.remove('dragging');
        el.style.transform = '';

        if (currentDeltaY >= DRAG_THRESHOLD) {
          goToChapter(targetChapter);
        }

        currentDeltaY = 0;
      });
    });
  }

  // ── DRAGGABLE UTILITY ──
  // Shared drag logic used by all level scripts.
  // Returns cleanup function to remove listeners.

  /**
   * makeDraggable(el)
   * Attaches mouse + touch drag handlers to an element.
   * Updates element position during drag.
   * Calls onDrop(x, y) when released, with final position.
   *
   * @param {HTMLElement} el - the element to make draggable
   * @param {Function} onDrop - called with (finalX, finalY) on release
   */
  function makeDraggable(el, onDrop) {
    let isDragging = false;
    let offsetX = 0;
    let offsetY = 0;

    function onMouseDown(e) {
      isDragging = true;
      const rect = el.getBoundingClientRect();
      // Offset keeps the grab point relative — feels natural
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
      el.classList.add('is-dragging');
      e.preventDefault();
    }

    function onMouseMove(e) {
      if (!isDragging) return;
      const parent = el.parentElement.getBoundingClientRect();
      el.style.left = (e.clientX - parent.left - offsetX) + 'px';
      el.style.top  = (e.clientY - parent.top  - offsetY) + 'px';
    }

    function onMouseUp(e) {
      if (!isDragging) return;
      isDragging = false;
      el.classList.remove('is-dragging');
      if (typeof onDrop === 'function') {
        const rect = el.getBoundingClientRect();
        onDrop(rect.left + rect.width / 2, rect.top + rect.height / 2);
      }
    }

    // Touch equivalents
    function onTouchStart(e) {
      isDragging = true;
      const rect = el.getBoundingClientRect();
      offsetX = e.touches[0].clientX - rect.left;
      offsetY = e.touches[0].clientY - rect.top;
      el.classList.add('is-dragging');
    }

    function onTouchMove(e) {
      if (!isDragging) return;
      const parent = el.parentElement.getBoundingClientRect();
      el.style.left = (e.touches[0].clientX - parent.left - offsetX) + 'px';
      el.style.top  = (e.touches[0].clientY - parent.top  - offsetY) + 'px';
      e.preventDefault();
    }

    function onTouchEnd(e) {
      if (!isDragging) return;
      isDragging = false;
      el.classList.remove('is-dragging');
      if (typeof onDrop === 'function') {
        const touch = e.changedTouches[0];
        onDrop(touch.clientX, touch.clientY);
      }
    }

    el.addEventListener('mousedown', onMouseDown);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd);
  }

  // Expose makeDraggable globally so level scripts can use it
  window.makeDraggable = makeDraggable;

  /**
   * isOverlapping(rect1, rect2, threshold)
   * Returns true if two DOMRects overlap by at least threshold%.
   * Used by level scripts to check if an item landed on a drop zone.
   *
   * Design rationale: exact center-point detection feels finicky.
   * Overlap detection is more forgiving and feels more natural —
   * like actually placing something on a surface.
   */
  function isOverlapping(rect1, rect2, threshold) {
    threshold = threshold || 0.4; // 40% overlap required by default
    const overlapX = Math.max(0, Math.min(rect1.right, rect2.right) - Math.max(rect1.left, rect2.left));
    const overlapY = Math.max(0, Math.min(rect1.bottom, rect2.bottom) - Math.max(rect1.top, rect2.top));
    const overlapArea = overlapX * overlapY;
    const smallerArea = Math.min(
      (rect1.right - rect1.left) * (rect1.bottom - rect1.top),
      (rect2.right - rect2.left) * (rect2.bottom - rect2.top)
    );
    return overlapArea / smallerArea >= threshold;
  }

  window.isOverlapping = isOverlapping;

  // ── INIT ──
  function init() {
    // Show the first chapter
    goToChapter(0);
    // Set up all page-turn drag handles
    initPageTurns();
  }

  // Run after DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
