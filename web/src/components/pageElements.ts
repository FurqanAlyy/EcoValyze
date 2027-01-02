const mainId = 'main';
export const mainProps = { id: mainId, tabIndex: -1 } as const;

export function getMainElement(): HTMLElement | null {
  return document.getElementById(mainId);
}

/** The ID of the button that opens a record, so the focus can return to it. */
export function getOpenerId(recordId: string): string {
  return `open-${recordId}`;
}
