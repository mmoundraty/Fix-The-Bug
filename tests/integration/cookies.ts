/** Stands in for `next/headers`: the cookies of one browser. */
export class CookieJar {
  private kept = new Map<string, string>();
  options: Record<string, unknown> | undefined;
  /** While a page is being rendered, Next.js lets nobody set a cookie. */
  rendering = false;
  get = (name: string) => (this.kept.has(name) ? { name, value: this.kept.get(name)! } : undefined);
  getAll = () => [...this.kept].map(([name, value]) => ({ name, value }));
  set = (name: string, value: string, options?: Record<string, unknown>) => {
    if (this.rendering) throw new Error('Cookies can only be modified in a Server Action or Route Handler.');
    this.options = options;
    if (options?.maxAge === 0) this.kept.delete(name);
    else this.kept.set(name, value);
  };
  delete = (name: string) => void this.kept.delete(name);
  clear = () => this.kept.clear();
}
