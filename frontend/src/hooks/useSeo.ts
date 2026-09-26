import { useEffect } from 'react';

const SITE_NAME = 'Gautam Store';

interface SeoOptions {
  title: string;
  description?: string;
  /** Set on a product page so search engines index the product, not the shell. */
  image?: string;
  type?: 'website' | 'product' | 'article';
  /** Private areas (account, admin, 404) ask crawlers to stay away. */
  robots?: string;
}

const setMeta = (
  selector: string,
  attribute: 'name' | 'property',
  key: string,
  content: string,
): void => {
  let tag = document.head.querySelector<HTMLMetaElement>(selector);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attribute, key);
    document.head.append(tag);
  }
  tag.content = content;
};

/**
 * Keeps the document title and social tags in sync with the current route.
 * Done in an effect rather than by rendering tags into the page, because
 * `document.head` is not part of React's tree.
 */
export const useSeo = ({
  title,
  description,
  image,
  type = 'website',
  robots,
}: SeoOptions): void => {
  useEffect(() => {
    const fullTitle = title === SITE_NAME ? title : `${title} | ${SITE_NAME}`;
    document.title = fullTitle;

    if (description) {
      setMeta('meta[name="description"]', 'name', 'description', description);
      setMeta('meta[property="og:description"]', 'property', 'og:description', description);
    }

    setMeta('meta[property="og:title"]', 'property', 'og:title', fullTitle);
    setMeta('meta[property="og:type"]', 'property', 'og:type', type);
    if (image) setMeta('meta[property="og:image"]', 'property', 'og:image', image);
    if (robots) setMeta('meta[name="robots"]', 'name', 'robots', robots);
  }, [title, description, image, type, robots]);
};

export { SITE_NAME };
