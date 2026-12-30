import type {ReactNode} from 'react';
import Heading from '@theme/Heading';
import styles from './styles.module.css';

type Feature = {
  title: string;
  description: string;
  code: string;
};

const features: Feature[] = [
  {
    title: 'Distributed metadata',
    description:
      'Each documentation root and nested directory owns a meta.json file next to the documents it describes.',
    code: 'docs/**/meta.json',
  },
  {
    title: 'Generated navigation',
    description:
      'The Navbar is generated from root metadata. Each active root gets a filesystem Sidebar without a SidebarsConfig file.',
    code: 'autoInclude',
  },
  {
    title: 'HTML and Raw output',
    description:
      'Builds emit rendered HTML and the original Markdown or MDX so agents can retrieve one document at a time.',
    code: 'kumodocs build',
  },
];

export default function HomepageFeatures(): ReactNode {
  return (
    <section className={styles.features}>
      <div className="container">
        <div className={styles.featureGrid}>
          {features.map((feature) => (
            <article className={styles.feature} key={feature.title}>
              <span className={styles.featureCode}>{feature.code}</span>
              <Heading as="h2">{feature.title}</Heading>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
