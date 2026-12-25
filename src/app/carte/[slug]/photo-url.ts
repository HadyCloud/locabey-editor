/** Address, in the editor, of an image of the website's repository (or waiting to be published there). */
export const photoUrl = (slug: string, path: string) =>
  `/carte/${slug}/photo?path=${encodeURIComponent(path)}`;
