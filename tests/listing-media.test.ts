// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeXmlProperties, parseXmlProperties } from "../lib/import-xml";
import { classifyMediaUrl, cleanMediaUrl, extractListingMedia, mediaEmbed } from "../lib/listing-media";

const fixture = (name: string) => readFileSync(join(__dirname, "fixtures", name), "utf8");

test("cleanMediaUrl: https only, upgrades http, rejects junk", () => {
  assert.equal(cleanMediaUrl(" http://youtu.be/abcDEF12345 "), "https://youtu.be/abcDEF12345");
  assert.equal(cleanMediaUrl("www.vimeo.com/123456789"), "https://www.vimeo.com/123456789");
  assert.equal(cleanMediaUrl("javascript:alert(1)"), null);
  assert.equal(cleanMediaUrl("not a url"), null);
  assert.equal(cleanMediaUrl(""), null);
});

test("classify + embed: YouTube, Vimeo, mp4, Matterport, unknown", () => {
  assert.equal(classifyMediaUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "video");
  assert.equal(classifyMediaUrl("https://my.matterport.com/show/?m=SxQL3iGyoDo"), "tour");
  assert.equal(classifyMediaUrl("https://cdn.example.com/thumb.jpg", "video"), null);
  assert.equal(classifyMediaUrl("https://example.com/x", "virtual_tour"), "tour");

  assert.deepEqual(mediaEmbed("https://youtu.be/dQw4w9WgXcQ"), {
    type: "iframe",
    src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0",
    provider: "YouTube",
  });
  assert.equal(mediaEmbed("https://vimeo.com/76979871")?.src, "https://player.vimeo.com/video/76979871?dnt=1");
  assert.equal(mediaEmbed("https://cdn.example.com/walk.mp4")?.type, "file");
  assert.equal(
    mediaEmbed("https://my.matterport.com/show/?m=SxQL3iGyoDo&foo=1")?.src,
    "https://my.matterport.com/show/?m=SxQL3iGyoDo&play=0&qs=1"
  );
  // Unknown hosts are never embedded, only linked.
  assert.equal(mediaEmbed("https://tours.some-agency.sk/123")?.type, "link");
});

test("generic XML: video and tour fields are read, images are not mistaken for media", () => {
  const xml = `<?xml version="1.0"?><properties><property>
    <id>M-1</id><title>Byt</title><description>Pekný byt na predaj.</description>
    <price>150000</price><city>Bratislava</city><country>Slovakia</country>
    <type>apartment</type><offer>sale</offer>
    <images><image>https://cdn.example.com/1.jpg</image></images>
    <video_url>https://www.youtube.com/watch?v=dQw4w9WgXcQ</video_url>
    <virtual_tour>https://my.matterport.com/show/?m=SxQL3iGyoDo</virtual_tour>
  </property><property>
    <id>M-2</id><title>Dom</title><description>Dom so záhradou.</description>
    <price>300000</price><city>Senec</city><country>Slovakia</country>
    <type>house</type><offer>sale</offer>
    <images><image>https://cdn.example.com/2.jpg</image></images>
  </property></properties>`;
  const { properties } = normalizeXmlProperties(parseXmlProperties(xml));
  assert.equal(properties[0].videoUrl, "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  assert.equal(properties[0].virtualTourUrl, "https://my.matterport.com/show/?m=SxQL3iGyoDo");
  assert.equal(properties[1].videoUrl, null);
  assert.equal(properties[1].virtualTourUrl, null);
});

test("nested <video><url> and provider links in other fields", () => {
  const media = extractListingMedia({
    video: { url: "https://vimeo.com/76979871", thumbnail: "https://cdn.example.com/t.jpg" },
    links: { link: ["https://agency.example.com/listing/5", "https://kuula.co/share/collection/7abc"] },
  });
  assert.equal(media.videoUrl, "https://vimeo.com/76979871");
  assert.equal(media.virtualTourUrl, "https://kuula.co/share/collection/7abc");
});

test("OpenImmo: FILMLINK and LINKS attachments become video / tour, not photos", () => {
  const xml = fixture("openimmo.xml").replace(
    '<anhang location="EXTERN" gruppe="DOKUMENTE">',
    '<anhang location="REMOTE" gruppe="FILMLINK"><anhangtitel>Video</anhangtitel><daten><pfad>https://youtu.be/dQw4w9WgXcQ</pfad></daten></anhang>' +
      '<anhang location="REMOTE" gruppe="LINKS"><anhangtitel>360° Rundgang</anhangtitel><daten><pfad>https://tour.example.at/w77</pfad></daten></anhang>' +
      '<anhang location="EXTERN" gruppe="DOKUMENTE">'
  );
  const { properties } = normalizeXmlProperties(parseXmlProperties(xml));
  const p = properties[0];
  assert.equal(p.videoUrl, "https://youtu.be/dQw4w9WgXcQ");
  assert.equal(p.virtualTourUrl, "https://tour.example.at/w77");
  assert.ok(p.imageUrls.every((u) => u.endsWith(".jpg")));
});
