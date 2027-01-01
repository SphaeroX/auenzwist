import { expect, test } from "vitest";
import { t } from "../../src/i18n/index";

// Measured (`docs/demo.md`): with stores outside the ring, 18 to 78 percent still arrive.
test("the encirclement says that stores beyond the ring go on", () => {
	expect(t("research.encirclement.how")).toBe(
		"Stelle auf allen vier Seiten einen Trupp auf. Ein freies Viertel hebt sie auf. Lager außerhalb nehmen weiter Waren an.",
	);
});
