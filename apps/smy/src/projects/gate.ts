import { createElement, type ComponentType } from 'react';
import { useCurrentProject } from '../project';
import { NoProject } from './NoProject';

/** Loyiha bo'yicha ishlaydigan sahifa: loyiha tanlanmaguncha so'rov yuborilmaydi. */
export function withProject(Page: ComponentType): ComponentType {
  function ProjectPage() {
    return createElement(useCurrentProject() ? Page : NoProject);
  }
  ProjectPage.displayName = `WithProject(${Page.displayName ?? Page.name})`;
  return ProjectPage;
}
