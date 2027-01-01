import { expect, it } from "vitest";
import { News } from "../../src/ui/news";

const ADVICE = "Die ersten Schritte sind getan.";

it("brings advice back that a warning pushed away unread", () => {
	const news = new News();
	news.advise(ADVICE, 0);
	news.warnAt("Kampf", null, 100);
	expect(news.current(200)?.text).toBe("Kampf");
	expect(news.current(9200)?.text).toBe(ADVICE);
});

it("brings it back after a mere hint as well", () => {
	const news = new News();
	news.advise(ADVICE, 0);
	news.hint("Angehalten", 100);
	expect(news.current(6200)?.text).toBe(ADVICE);
});

it("does not repeat advice that could be read", () => {
	const news = new News();
	news.advise(ADVICE, 0);
	news.warnAt("Kampf", null, 4100);
	expect(news.current(13_200)).toBeNull();
});
