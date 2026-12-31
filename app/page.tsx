import {
  FiArrowUpRight,
  FiArrowDown,
  FiArrowUp,
  FiDownload,
  FiMail,
  FiLinkedin,
  FiPlus,
  FiBarChart2,
  FiUsers,
  FiClock,
  FiClipboard,
} from "react-icons/fi";
import Header, { LocalTime, Mark } from "./Header";
import Board from "./Board";
import Sunset from "./Sunset";
import { credentials, email, expertise, linkedin, resume, roles } from "./data";

const symbols = [FiUsers, FiClock, FiClipboard, FiBarChart2];

function SectionTitle({ n, title }: { n: string; title: string }) {
  return (
    <div className="sectionHeading">
      <span className="mono serial">{n} / 04</span>
      <h2>{title}</h2>
    </div>
  );
}

function Download() {
  return (
    <a className="button outline" download href={resume}>
      <FiDownload aria-hidden="true" /> Download résumé
    </a>
  );
}

export default function Home() {
  return (
    <>
      <a className="skip" href="#overview">
        Skip to content
      </a>
      <Header />
      <main>
        <section id="overview" className="wrap">
          <div className="hero">
            <div className="intro">
              <div className="status mono">
                <i />
                Open to opportunities
              </div>
              <h1>
                Nirakar
                <br /> Sahoo
                <span aria-hidden="true" />
              </h1>
              <h2>HR Operations &amp; Shared Services</h2>
              <p>
                I’ve spent 12+ years in logistics and fulfillment, including 7+
                years in HR helping employees with onboarding, payroll and
                workplace concerns.
              </p>
              <div className="actions">
                <a className="button primary" href="#contact">
                  Get in touch <FiArrowUpRight aria-hidden="true" />
                </a>
                <Download />
              </div>
            </div>
            <Board />
          </div>
          <div className="foot">
            <LocalTime />
            <a className="scroll mono" href="#experience">
              Scroll to explore <FiArrowDown aria-hidden="true" />
            </a>
          </div>
        </section>

        <section className="wrap detail" id="experience">
          <SectionTitle n="01" title="Experience" />
          <div className="roles">
            {roles.map(({ title, period, company, work }, i) => (
              <details open={i === 0} key={title}>
                <summary>
                  <span className="period mono">{period}</span>
                  <span className="job">{title}</span>
                  <span className="company">{company}</span>
                  <span className="expand">
                    <FiPlus aria-hidden="true" />
                  </span>
                </summary>
                <div className="responsibilities">
                  <ul>
                    {work.map((text) => (
                      <li key={text}>{text}</li>
                    ))}
                  </ul>
                </div>
              </details>
            ))}
          </div>
        </section>

        <section className="wrap detail" id="expertise">
          <SectionTitle n="02" title="Expertise" />
          <div className="skills">
            {expertise.map(([title, text, tools], i) => {
              const Icon = symbols[i];
              return (
                <article key={title}>
                  <Icon aria-hidden="true" />
                  <h3>{title}</h3>
                  <p>{text}</p>
                  <small className="mono">{tools}</small>
                </article>
              );
            })}
          </div>
        </section>

        <section className="wrap detail" id="credentials">
          <SectionTitle n="03" title="Credentials" />
          <div className="credentials">
            {credentials.map(([title, rows]) => (
              <article key={title}>
                <h3>{title}</h3>
                {title === "Recognition" && (
                  <p>IKYA Human Capital Solutions (Quess Corp Limited)</p>
                )}
                {rows.map(([item, detail]) => (
                  <div className="line" key={item}>
                    <span>{item}</span>
                    {detail && <span className="mono">{detail}</span>}
                  </div>
                ))}
              </article>
            ))}
          </div>
        </section>

        <section className="wrap detail" id="contact">
          <SectionTitle n="04" title="Contact" />
          <div>
            <h3>
              Get in touch<span>.</span>
            </h3>
            <p>
              I’m open to roles in HR operations, shared services and people
              management.
            </p>
            <a className="email" href={"mailto:" + email}>
              <FiMail /> {email} <FiArrowUpRight />
            </a>
            <div className="actions">
              <a
                className="button primary"
                rel="noopener noreferrer"
                target="_blank"
                href={linkedin}
              >
                <FiLinkedin /> LinkedIn <FiArrowUpRight />
              </a>
              <Download />
            </div>
          </div>
        </section>
      </main>
      <footer className="wrap foot">
        <a aria-label="Nirakar Sahoo home" className="brand" href="#overview">
          <Mark />
        </a>
        <a className="scroll mono" href="#overview">
          Back to top <FiArrowUp />
        </a>
      </footer>
      <Sunset />
    </>
  );
}
