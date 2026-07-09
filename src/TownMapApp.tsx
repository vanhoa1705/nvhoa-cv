"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hud from './town-map/Hud';
import MapLayer from './town-map/MapLayer';
import Panel from './town-map/Panel';
import { MAP_HEIGHT, MAP_LAYOUT, MAP_WIDTH, PLAYER_SIZE, type MapLayoutEntry } from './town-map-layout';
import type { CVArea } from './cv-types';
import { companies, heroCopy, legend, locations } from './town-data';

const e = (type: React.ElementType, props?: Record<string, unknown> | null, ...children: React.ReactNode[]) =>
  React.createElement(type, props, ...children);

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function distance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function pointInRect(point, rect, padding = 0) {
  return (
    point.x >= rect.x - padding &&
    point.x <= rect.x + rect.w + padding &&
    point.y >= rect.y - padding &&
    point.y <= rect.y + rect.h + padding
  );
}

function isCompanyArea(area: CVArea | null | undefined): area is CVArea & { projects: { title: string }[] } {
  return Boolean(area && 'projects' in area);
}

export default function TownMapApp() {
  type ZonedArea = CVArea & { map: MapLayoutEntry };

  const stageRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<{ x: number; y: number }>({ x: 605, y: 450 });
  const targetRef = useRef<{ x: number; y: number }>({ x: 605, y: 450 });
  const manualDirectionRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const activeAreaRef = useRef<ZonedArea | null>(null);
  const dismissedZoneRef = useRef<string | null>(null);
  const pendingAreaRef = useRef<ZonedArea | null>(null);
  const currentTargetZoneRef = useRef<ZonedArea | null>(null);
  const animationRef = useRef(0);
  const previousTimeRef = useRef(0);

  const [ready, setReady] = useState(false);
  const [activeArea, setActiveArea] = useState<ZonedArea | null>(null);
  const [pendingArea, setPendingArea] = useState<ZonedArea | null>(null);
  const [projectIndex, setProjectIndex] = useState(0);
  const [toast, setToast] = useState('Click a house or sign to start exploring.');
  const [hoveredLabel, setHoveredLabel] = useState('');
  const [showHowTo, setShowHowTo] = useState(false);
  const [compactHudOpen, setCompactHudOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [visited, setVisited] = useState(() => new Set());
  const [playerPosition, setPlayerPosition] = useState<{ x: number; y: number }>({ x: 605, y: 450 });
  const [stageSize, setStageSize] = useState({ width: MAP_WIDTH, height: MAP_HEIGHT });
  const controlsLocked = Boolean(activeArea || pendingArea);
  const scaleX = stageSize.width / MAP_WIDTH;
  const scaleY = stageSize.height / MAP_HEIGHT;

  const zones = useMemo(
    () =>
      [...locations, ...companies].map((item) => ({
        ...item,
        map: MAP_LAYOUT[item.id]
      })) as ZonedArea[],
    []
  );

  const quickVisitZones = useMemo(() => locations, []);
  const workVisitZones = useMemo(() => companies, []);

  const promptEnter = useCallback((zone: ZonedArea | null) => {
    if (!zone) return;
    pendingAreaRef.current = zone;
    manualDirectionRef.current = { x: 0, y: 0 };
    targetRef.current = { x: playerRef.current.x, y: playerRef.current.y };
    currentTargetZoneRef.current = null;
    setPendingArea(zone);
    setActiveArea(null);
    activeAreaRef.current = null;
    setToast(`Enter ${zone.label}?`);
  }, []);

  const openArea = useCallback((zone: ZonedArea | null) => {
    if (!zone) return;
    dismissedZoneRef.current = null;
    pendingAreaRef.current = null;
    manualDirectionRef.current = { x: 0, y: 0 };
    targetRef.current = { x: playerRef.current.x, y: playerRef.current.y };
    currentTargetZoneRef.current = null;
    setPendingArea(null);
    activeAreaRef.current = zone;
    setActiveArea(zone);
    setProjectIndex(0);
    setVisited((previous) => {
      const next = new Set(previous);
      next.add(zone.id);
      return next;
    });
    setToast(`${zone.label} unlocked. The quest board is open.`);
  }, []);

  const travelToZone = useCallback((zone: ZonedArea | null) => {
    if (!zone?.map) return;
    currentTargetZoneRef.current = zone;
    targetRef.current = { x: zone.map.anchor.x, y: zone.map.anchor.y };
    setToast(`Traveling to ${zone.label}...`);
    setHoveredLabel(zone.label);
  }, []);

  const confirmEnter = useCallback(() => {
    const zone = pendingAreaRef.current;
    if (!zone) return;
    pendingAreaRef.current = null;
    setPendingArea(null);
    openArea(zone);
  }, [openArea]);

  const declineEnter = useCallback(() => {
    const zone = pendingAreaRef.current;
    if (zone) {
      dismissedZoneRef.current = zone.id;
    }
    manualDirectionRef.current = { x: 0, y: 0 };
    targetRef.current = { x: playerRef.current.x, y: playerRef.current.y };
    currentTargetZoneRef.current = null;
    pendingAreaRef.current = null;
    setPendingArea(null);
    setToast('Okay — keep exploring the town.');
  }, []);

  const moveProject = useCallback((delta: number) => {
    const currentArea = activeAreaRef.current;
    if (!isCompanyArea(currentArea) || !currentArea.projects.length) return;
    setProjectIndex((currentIndex) => (currentIndex + delta + currentArea.projects.length) % currentArea.projects.length);
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === 'undefined') return;
    const updateStageSize = () => {
      const rect = stage.getBoundingClientRect();
      setStageSize({ width: rect.width, height: rect.height });
    };
    updateStageSize();
    const observer = new ResizeObserver(updateStageSize);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setReady(true);

    const compactQuery = window.matchMedia('(max-width: 920px)');
    const mobileQuery = window.matchMedia('(max-width: 820px)');
    const syncCompactHud = () => {
      setCompactHudOpen(!compactQuery.matches);
    };
    const syncMobileState = () => {
      setIsMobile(mobileQuery.matches);
    };
    syncCompactHud();
    syncMobileState();
    compactQuery.addEventListener('change', syncCompactHud);
    mobileQuery.addEventListener('change', syncMobileState);

    const onKeyDown = (event) => {
      if (isCompanyArea(activeAreaRef.current) && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        event.preventDefault();
        moveProject(event.key === 'ArrowLeft' ? -1 : 1);
        return;
      }
      const locked = Boolean(activeAreaRef.current || pendingAreaRef.current);
      if (pendingAreaRef.current && event.key === 'Enter') {
        event.preventDefault();
        confirmEnter();
        return;
      }
      if (locked && event.key !== 'Escape') {
        return;
      }
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown' || event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'w' || event.key === 'a' || event.key === 's' || event.key === 'd') {
        event.preventDefault();
      }
      if (event.key === 'Escape' && pendingAreaRef.current) {
        declineEnter();
        return;
      }
      if (event.key === 'ArrowUp' || event.key === 'w') manualDirectionRef.current.y = -1;
      if (event.key === 'ArrowDown' || event.key === 's') manualDirectionRef.current.y = 1;
      if (event.key === 'ArrowLeft' || event.key === 'a') manualDirectionRef.current.x = -1;
      if (event.key === 'ArrowRight' || event.key === 'd') manualDirectionRef.current.x = 1;
      if (event.key === 'Escape') {
        dismissedZoneRef.current = activeAreaRef.current?.id || null;
        activeAreaRef.current = null;
        setActiveArea(null);
        setToast('Quest board closed. Keep exploring the town.');
      }
    };

    const onKeyUp = (event) => {
      if (activeAreaRef.current || pendingAreaRef.current) {
        return;
      }
      if (event.key === 'ArrowUp' || event.key === 'w') {
        if (manualDirectionRef.current.y < 0) manualDirectionRef.current.y = 0;
      }
      if (event.key === 'ArrowDown' || event.key === 's') {
        if (manualDirectionRef.current.y > 0) manualDirectionRef.current.y = 0;
      }
      if (event.key === 'ArrowLeft' || event.key === 'a') {
        if (manualDirectionRef.current.x < 0) manualDirectionRef.current.x = 0;
      }
      if (event.key === 'ArrowRight' || event.key === 'd') {
        if (manualDirectionRef.current.x > 0) manualDirectionRef.current.x = 0;
      }
    };

    const handleMove = (event) => {
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const x = clamp((event.clientX - rect.left) * (MAP_WIDTH / rect.width), PLAYER_SIZE, MAP_WIDTH - PLAYER_SIZE);
      const y = clamp((event.clientY - rect.top) * (MAP_HEIGHT / rect.height), PLAYER_SIZE, MAP_HEIGHT - PLAYER_SIZE);
      const hoveredZone = zones.find((zone) => pointInRect({ x, y }, zone.map.box, 12));
      setHoveredLabel(hoveredZone?.label || '');
    };

    const tick = (time) => {
      const delta = previousTimeRef.current ? Math.min((time - previousTimeRef.current) / 1000, 0.05) : 0.016;
      previousTimeRef.current = time;

      const position = playerRef.current;
      if (activeAreaRef.current || pendingAreaRef.current) {
        setPlayerPosition({ x: position.x, y: position.y });
        animationRef.current = window.requestAnimationFrame(tick);
        return;
      }
      const manualDirection = manualDirectionRef.current;
      const isManual = manualDirection.x !== 0 || manualDirection.y !== 0;
      const speed = 150;

      if (isManual) {
        position.x += manualDirection.x * speed * delta;
        position.y += manualDirection.y * speed * delta;
        targetRef.current = { x: position.x, y: position.y };
        currentTargetZoneRef.current = null;
      } else {
        const dx = targetRef.current.x - position.x;
        const dy = targetRef.current.y - position.y;
        const distanceToTarget = Math.hypot(dx, dy);
        if (distanceToTarget > 1) {
          const step = Math.min(speed * delta, distanceToTarget);
          position.x += (dx / distanceToTarget) * step;
          position.y += (dy / distanceToTarget) * step;
        }
      }

      position.x = clamp(position.x, PLAYER_SIZE, MAP_WIDTH - PLAYER_SIZE);
      position.y = clamp(position.y, PLAYER_SIZE, MAP_HEIGHT - PLAYER_SIZE);

      const arrivedZone = currentTargetZoneRef.current;
      if (arrivedZone && distance(position, arrivedZone.map.anchor) < 12) {
        promptEnter(arrivedZone);
        currentTargetZoneRef.current = null;
      }

      const zoneHit = zones.find((zone) => pointInRect(position, zone.map.box, 12));
      const dismissedZone = dismissedZoneRef.current ? zones.find((zone) => zone.id === dismissedZoneRef.current) : null;
      if (dismissedZone && !pointInRect(position, dismissedZone.map.box, 12)) {
        dismissedZoneRef.current = null;
      }
      if (
        zoneHit &&
        activeAreaRef.current?.id !== zoneHit.id &&
        pendingAreaRef.current?.id !== zoneHit.id &&
        dismissedZoneRef.current !== zoneHit.id
      ) {
        promptEnter(zoneHit);
      }

      setPlayerPosition({ x: position.x, y: position.y });
      animationRef.current = window.requestAnimationFrame(tick);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointermove', handleMove);

    animationRef.current = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(animationRef.current);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', handleMove);
      compactQuery.removeEventListener('change', syncCompactHud);
      mobileQuery.removeEventListener('change', syncMobileState);
    };
  }, [confirmEnter, declineEnter, moveProject, promptEnter, zones]);

  const openZone = (zone) => {
    if (!zone) return;
    dismissedZoneRef.current = null;
    pendingAreaRef.current = null;
    setPendingArea(null);
    activeAreaRef.current = null;
    setActiveArea(null);
    setProjectIndex(0);
    travelToZone(zone);
  };

  const closePanel = () => {
    dismissedZoneRef.current = activeAreaRef.current?.id || activeArea?.id || null;
    setActiveArea(null);
    setProjectIndex(0);
    activeAreaRef.current = null;
    setToast('Popup closed. Keep exploring the town.');
  };

  return e(
    'div',
    { className: 'app' },
    e(MapLayer, {
      stageRef,
      zones,
      activeAreaId: activeArea?.id || null,
      visited,
      playerPosition,
      scaleX,
      scaleY,
      playerSize: PLAYER_SIZE,
      onOpenZone: openZone,
      onHoverZone: setHoveredLabel
    }),
    isMobile &&
      e(
        'div',
        { className: 'mobile-blocker' },
        e(
          'div',
          { className: 'mobile-blocker-card hero-card' },
          e('h1', null, 'Mobile not supported'),
          e(
            'p',
            null,
            'This CV town is designed for desktop screens. Please open it on a larger display to explore the houses and popups.'
          )
        )
      ),
    pendingArea &&
      e(
        'div',
        { className: 'confirm-backdrop', onClick: declineEnter },
        e(
          'div',
          { className: 'confirm-card', onClick: (event: React.MouseEvent) => event.stopPropagation() },
          e('h3', { className: 'confirm-title' }, `Enter ${pendingArea.label}?`),
          e('p', { className: 'confirm-text' }, 'Opening this area will show the full CV popup for this location.'),
          e(
            'div',
            { className: 'confirm-actions' },
            e('button', { type: 'button', className: 'confirm-btn secondary', onClick: declineEnter }, 'Not now'),
            e('button', { type: 'button', className: 'confirm-btn primary', onClick: confirmEnter }, 'Enter')
          )
        )
      ),
    !ready &&
      e(
        'div',
        { className: 'loading' },
        e(
          'div',
          { className: 'loading-card hero-card' },
          e('div', { className: 'spinner' }),
          e('h1', null, 'Building your mini town...'),
          e('p', null, 'Preparing the cute 2D neighborhood, the quest boards, and the CV houses.')
        )
      ),
    !isMobile &&
      e(
        'div',
        { className: `scene-hud ${compactHudOpen ? 'hud-open' : 'hud-closed'}` },
        e(Hud, {
          heroCopy,
          legend,
          hoveredLabel,
          showHowTo,
          compactHudOpen,
          quickVisitZones,
          workVisitZones,
          activeAreaId: activeArea?.id || null,
          visited,
          onOpenZone: openZone,
          onToggleHowTo: () => setShowHowTo((current) => !current),
          onToggleHud: () => setCompactHudOpen((current) => !current),
          onMoveStart: (direction) => {
            if (controlsLocked) return;
            if (direction === 'up') manualDirectionRef.current.y = -1;
            if (direction === 'down') manualDirectionRef.current.y = 1;
            if (direction === 'left') manualDirectionRef.current.x = -1;
            if (direction === 'right') manualDirectionRef.current.x = 1;
            currentTargetZoneRef.current = null;
            setToast('Walking with arrow controls.');
          },
          onMoveEnd: (direction) => {
            if (controlsLocked) return;
            if (direction === 'up' && manualDirectionRef.current.y < 0) manualDirectionRef.current.y = 0;
            if (direction === 'down' && manualDirectionRef.current.y > 0) manualDirectionRef.current.y = 0;
            if (direction === 'left' && manualDirectionRef.current.x < 0) manualDirectionRef.current.x = 0;
            if (direction === 'right' && manualDirectionRef.current.x > 0) manualDirectionRef.current.x = 0;
          }
        }),
        e(Panel, {
          activeArea,
          projectIndex,
          onPrevProject: () => moveProject(-1),
          onNextProject: () => moveProject(1),
          onClose: closePanel
        }),
        e('div', { className: 'toast' }, toast)
      )
  );
}
