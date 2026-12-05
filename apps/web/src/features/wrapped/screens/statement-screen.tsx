import { cssVariables } from "../css-variables";
import { WrappedEmphasis } from "../wrapped-emphasis";
import { textFit, type StatementScreen as Statement } from "../wrapped-screen";

const plainText = (text: string) => text.replace(/<\/?b>/g, "");

export const StatementScreen = ({ screen }: { screen: Statement }) => (
  <div className="text">
    {screen.lead && <p className="lead">{screen.lead}</p>}
    <h2
      className="big"
      style={cssVariables({ "--fit": textFit(plainText(screen.text)) })}
    >
      <WrappedEmphasis text={screen.text} />
    </h2>
    {screen.sub && (
      <p className="sub">
        <WrappedEmphasis text={screen.sub} />
      </p>
    )}
    {screen.roast && <p className="roast">{screen.roast}</p>}
  </div>
);
