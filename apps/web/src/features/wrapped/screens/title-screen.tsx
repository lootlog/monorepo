import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cssVariables } from "../css-variables";
import { textFit, type TitleScreen as Title } from "../wrapped-screen";

const FITTING_TITLE_WORD = 9;

export const TitleScreen = ({
  screen,
  finale,
}: {
  screen: Title;
  finale: ReactNode;
}) => {
  const { t } = useTranslation();

  return (
    <div className="crown">
      <p className="lead">{screen.lead}</p>
      <h2
        className="award"
        style={cssVariables({
          "--fit": textFit(screen.title, FITTING_TITLE_WORD),
        })}
      >
        {screen.title}
      </h2>
      <p className="motto">{screen.line}</p>
      {screen.nick && (
        <figure className="plate">
          <figcaption>{t("wrapped.story.title.inGame")}</figcaption>
          <p>
            <span>{screen.nick}</span>
            <em>{screen.title}</em>
          </p>
        </figure>
      )}
      {screen.facts.length > 0 && (
        <dl className="tally">
          {screen.facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {screen.roast && <p className="roast">{screen.roast}</p>}
      {finale}
    </div>
  );
};
