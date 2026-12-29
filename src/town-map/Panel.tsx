import React from 'react';
import type { CVArea, CVCompany, CVProject } from '../cv-types';

const e: typeof React.createElement = React.createElement;

function isCompanyArea(area: CVArea): area is CVCompany {
  return 'projects' in area;
}

interface PanelProps {
  activeArea: CVArea | null;
  /** The scrolling card: with focus on it, the arrow and page keys scroll. */
  dialogRef: React.RefObject<HTMLElement | null>;
  projectIndex: number;
  onPrevProject: () => void;
  onNextProject: () => void;
  onClose: () => void;
}

export default function Panel({ activeArea, dialogRef, projectIndex, onPrevProject, onNextProject, onClose }: PanelProps) {
  if (!activeArea) return null;

  const isCompany = isCompanyArea(activeArea);
  const projects: CVProject[] = isCompany ? activeArea.projects : [];
  const highlights = isCompany ? activeArea.highlights : activeArea.copy.bullets ?? [];
  const currentProject = isCompany ? projects[projectIndex % projects.length] : null;

  return e(
    'div',
    { className: 'modal-backdrop', onClick: onClose },
    e(
      'aside',
      {
        ref: dialogRef,
        tabIndex: -1,
        className: 'card modal-card',
        role: 'dialog',
        'aria-modal': true,
        'aria-label': activeArea.label,
        onClick: (event: React.MouseEvent) => event.stopPropagation()
      },
      e(
        'header',
        { className: 'modal-header' },
        e(
          'div',
          null,
          e('h2', null, isCompany ? `${activeArea.label} • ${activeArea.role} • ${activeArea.period}` : activeArea.label),
          e('div', { className: 'section-tag' }, isCompany ? 'Work Experience' : activeArea.panelTag || 'Quest board')
        ),
        e('button', { className: 'close-btn', onClick: onClose, 'aria-label': 'Close panel' }, '×')
      ),
      e(
        'div',
        { className: 'modal-body' },
        !isCompany &&
          !Array.isArray(activeArea.copy?.skillGroups) &&
          e(
            'section',
            { className: 'content-card' },
            e('h4', { className: 'card-title' }, activeArea.copy?.heading || activeArea.label),
            activeArea.copy?.subheading && e('p', { className: 'card-subtitle' }, activeArea.copy.subheading)
          ),
        !isCompany &&
          Array.isArray(activeArea.copy?.paragraphs) &&
          e(
            'section',
            { className: 'content-card' },
            activeArea.copy.paragraphs.map((paragraph, index) =>
              e('p', { key: `${activeArea.label}-p-${index}`, style: { marginTop: index === 0 ? 0 : 10 } }, paragraph)
            )
          ),
        highlights.length > 0 &&
          e(
            'section',
            { className: 'content-card' },
            e('h4', { className: 'card-title' }, 'Highlights'),
            e(
              'ul',
              null,
              highlights.map((item, index) => e('li', { key: `${activeArea.label}-bullet-${index}` }, item))
            )
          ),
        !isCompany &&
          Array.isArray(activeArea.copy?.skillGroups) &&
          e(
            'div',
            { style: { display: 'grid', gap: 14 } },
            activeArea.copy.skillGroups.map((group) =>
              e(
                'section',
                { key: group.title, className: 'content-card' },
                e('h4', { className: 'card-title' }, group.title),
                e('ul', null, group.items.map((item, index) => e('li', { key: `${group.title}-${index}` }, item)))
              )
            )
          ),
        !isCompany &&
          Array.isArray(activeArea.copy?.contact) &&
          e(
            'section',
            { className: 'content-card' },
            e(
              'ul',
              { style: { marginTop: 0 } },
              activeArea.copy.contact.map((entry) =>
                e(
                  'li',
                  { key: entry.label },
                  e('strong', null, `${entry.label}: `),
                  e('a', { href: `${entry.value.includes('@') ? 'mailto' : 'tel'}:${entry.value}` }, entry.value)
                )
              )
            )
          ),
        isCompany &&
          currentProject &&
          e(
            'section',
            { className: 'content-card project-card' },
            e(
              'div',
              { className: 'project-head' },
              e('h4', { className: 'card-title', style: { marginBottom: 0 } }, currentProject.title),
              e(
                'div',
                { className: 'project-nav' },
                e('span', { className: 'project-counter project-counter-inline' }, `${projectIndex + 1} / ${projects.length}`),
                e('button', { type: 'button', className: 'arrow-btn', onClick: onPrevProject, 'aria-label': 'Previous project' }, '◀'),
                e('button', { type: 'button', className: 'arrow-btn', onClick: onNextProject, 'aria-label': 'Next project' }, '▶')
              )
            ),
            e('p', { className: 'card-subtitle' }, currentProject.description),
            e('p', { className: 'card-subtitle', style: { marginTop: 10 } }, e('strong', null, 'Using: '), currentProject.using.join(' · ')),
            currentProject.role &&
              e(
                'div',
                { className: 'role-list' },
                e('p', { className: 'card-subtitle', style: { marginTop: 0, marginBottom: 12 } }, e('strong', null, 'Role:')),
                currentProject.role.map((item) =>
                  e(
                    'div',
                    { className: 'role-item', key: item },
                    e('span', { className: 'role-bullet' }, '•'),
                    e('span', null, item)
                  )
                )
              )
          ),
        !isCompany &&
          e(
            'section',
            { className: 'content-card' },
            e('h4', { className: 'card-title' }, 'Location note'),
            e('p', { className: 'card-subtitle' }, `${activeArea.panelTag || activeArea.label} is now open.`)
          )
      ),
      e(
        'div',
        { className: 'footer-note' },
        'Tip: use the left and right arrow keys to switch projects in a company, or press Escape to go back to the village.'
      )
    )
  );
}
