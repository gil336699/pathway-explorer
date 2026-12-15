// Printing from a tab the explorer opened (Print on the lab's page). Chrome and Firefox print when the page asks;
// Safari prints only from a click, and ignores window.print() otherwise: it returns at once and never fires
// beforeprint. So the tab tries, and if printing didn't start, it asks for one click.

type Printable = Pick<Window, 'print' | 'addEventListener' | 'removeEventListener'>

/** asks the browser to print; true if it started (beforeprint fired before print() returned) */
export function tryPrint(w: Printable = window): boolean {
  let started = false
  const mark = () => {
    started = true
  }
  w.addEventListener('beforeprint', mark)
  try {
    w.print()
  } finally {
    w.removeEventListener('beforeprint', mark)
  }
  return started
}
