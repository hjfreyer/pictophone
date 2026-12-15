const KEY = "pictophone.playerId";

/** This browser's player ID. Kept in local storage so a refresh resumes the same seat. */
export function playerId(): string {
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  return id;
}
