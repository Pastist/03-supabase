// The breed dictionary lookup (FR-2.2, FR-2.4, FR-2.5): case, hyphens and punctuation do not matter.
import {assertEquals} from "jsr:@std/assert@^1";
import {dogBreeds} from "../src/application/dog-breeds.ts";

Deno.test("dogBreeds.pathFor: Russian names ignore case, hyphens and punctuation — FR-2.4", () => {
    assertEquals(dogBreeds.pathFor("Корги"), "corgi");
    assertEquals(dogBreeds.pathFor("корги!"), "corgi");
    assertEquals(dogBreeds.pathFor("«Корги»"), "corgi");
    assertEquals(dogBreeds.pathFor("чау-чау"), "chow");
    assertEquals(dogBreeds.pathFor("йоркширский терьер?"), "terrier/yorkshire");
});

Deno.test("dogBreeds.pathFor: a Latin service path with a sub-breed is kept — FR-2.4", () => {
    assertEquals(dogBreeds.pathFor("corgi"), "corgi");
    assertEquals(dogBreeds.pathFor("Terrier/Yorkshire"), "terrier/yorkshire");
});

Deno.test("dogBreeds.pathFor: an unknown word is not a breed — FR-2.5", () => {
    assertEquals(dogBreeds.pathFor("пожалуйста"), undefined);
    assertEquals(dogBreeds.pathFor(""), undefined);
});

Deno.test("dogBreeds.nameFor: Russian caption from the dictionary, an unknown breed keeps the service code — FR-2.2", () => {
    assertEquals(dogBreeds.nameFor("terrier-yorkshire"), "Йоркширский терьер");
    assertEquals(dogBreeds.nameFor("corgi"), "Корги");
    assertEquals(dogBreeds.nameFor("unknownbreed"), "unknownbreed");
    assertEquals(dogBreeds.nameFor(""), "Собака");
});
