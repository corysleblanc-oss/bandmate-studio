/**
 * Opens a page outside the app. A browser blocks a new tab opened after waiting on the network, so the link
 * takes over this view instead; the page it leads to offers the way back.
 */
export function openLink(url: string): Promise<void> {
  window.location.assign(url);
  return Promise.resolve();
}
