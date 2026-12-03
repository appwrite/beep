import { type Project, regionName } from '@/projects/api';

export type Status = 'firing' | 'healthy';
export type Sort = 'recent' | 'name';

/** Each group lists the values to keep, an empty one keeping everything; `sort` always holds one order. */
export type ProjectFilter = {
  status: Status[];
  /** Region codes, such as `fra`. */
  region: string[];
  sort: Sort[];
};

export const allProjects: ProjectFilter = { status: [], region: [], sort: ['recent'] };

export const sortLabels: Record<Sort, string> = { recent: 'Recently updated', name: 'Name' };

/**
 * The projects a filter and search keep, in its order. The list arrives most recently updated first, so that order
 * needs no sorting.
 */
export function filterProjects(
  projects: Project[],
  filter: ProjectFilter,
  search: string,
  firing: (id: string) => number,
): Project[] {
  const term = search.trim().toLowerCase();
  const kept = projects.filter(
    (project) =>
      (term === '' || project.name.toLowerCase().includes(term) || project.id.toLowerCase().includes(term)) &&
      (filter.region.length === 0 || filter.region.includes(project.region)) &&
      (filter.status.length === 0 || filter.status.includes(firing(project.id) > 0 ? 'firing' : 'healthy')),
  );
  return filter.sort[0] === 'name' ? [...kept].sort((a, b) => a.name.localeCompare(b.name)) : kept;
}

/** The regions the projects are in, by name. */
export function regions(projects: Project[]): { value: string; label: string }[] {
  return [...new Set(projects.map((project) => project.region))]
    .map((region) => ({ value: region, label: regionName(region) }))
    .sort((a, b) => a.label.localeCompare(b.label));
}
