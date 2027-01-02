import test from "node:test";
import assert from "node:assert/strict";
import { normalizeContactPhone, phoneInputFromSaved, phoneMatchesSearch, contactPhoneCountries } from "../src/shared/lib/contact-phone";

test("German and Ukrainian national numbers use chosen phone country, stripping national trunk zero", () => {
  assert.equal(normalizeContactPhone("0151 23456789", "DE"), "+4915123456789");
  assert.equal(normalizeContactPhone("15123456789", "DE"), "+4915123456789");
  assert.equal(normalizeContactPhone("095 123 45 67", "UA"), "+380951234567");
  assert.equal(normalizeContactPhone("095 123 45 67", "DE"), "+49951234567"); // a valid German landline; the chosen region must be respected
});
test("full numbers and 00 international prefix take precedence over selected region", () => {
  assert.equal(normalizeContactPhone("+380 95 123 45 67", "DE"), "+380951234567");
  assert.equal(normalizeContactPhone("0049 (151) 23456789", "UA"), "+4915123456789");
  assert.equal(normalizeContactPhone("+39 02 12345678"), "+390212345678");
  assert.equal(normalizeContactPhone("+380951234567"), "+380951234567");
});
test("invalid inputs, missing codes and extensions are not stored", () => {
  for(const value of ["", "123", "+49", "+1234567890123456", "abc +4915123456789", "+4915123456789 ext 3", "+++4915123456789"]) {
    assert.equal(normalizeContactPhone(value,"DE"),null);
  }
  assert.equal(normalizeContactPhone("0951234567",""),null);
  assert.equal(normalizeContactPhone("015123456789"),null);
});
test("saved explicit numbers restore country; legacy national numbers require choice", () => {
  assert.deepEqual(phoneInputFromSaved("+380951234567"), {country:"UA",phone:"951234567"});
  assert.deepEqual(phoneInputFromSaved("015123456789"), {country:"",phone:"015123456789"});
  assert.deepEqual(phoneInputFromSaved(""), {country:"DE",phone:""});
});
test("country-code search matches only explicit international numbers; national search still works", () => {
  assert.ok(phoneMatchesSearch("+4915123456789","+49"));
  assert.ok(phoneMatchesSearch("+4915123456789","0049"));
  assert.ok(phoneMatchesSearch("015123456789","123456"));
  assert.ok(!phoneMatchesSearch("4915123456789","+49"));
  assert.ok(!phoneMatchesSearch("+380951234567","+49"));
  assert.ok(!phoneMatchesSearch("+380951234567","+"));
});
test("country selector contains German and Ukrainian labels and independent international regions", () => {
  for(const language of ["de","ru"]){
    const options=contactPhoneCountries(language);
    assert.ok(options.some(x=>x.country==="DE"&&x.code==="+49"));
    assert.ok(options.some(x=>x.country==="UA"&&x.code==="+380"));
    assert.ok(options.length>200);
  }
});

test("checkout schema rejects ambiguous saved numbers and accepts phone regions independent of shipping", async () => {
  const {checkoutFormSchema} = await import("../src/shared/constants/checkout-form-schema");
  const fixture = {
    firstName:"Test",lastName:"Customer",email:"test@example.com",address:"Teststraße",houseNumber:"1",
    city:"Berlin",country:"DEU",zip:"10115",shippingMethod:"BILLING_ADDRESS",contactForm:"WA"
  };
  assert.ok(checkoutFormSchema.safeParse({...fixture,phone:"0951234567",phoneCountry:"UA"}).success);
  assert.ok(checkoutFormSchema.safeParse({...fixture,phone:"+380951234567"}).success);
  assert.equal(checkoutFormSchema.safeParse({...fixture,phone:"0951234567",phoneCountry:""}).success,false);
  assert.equal(checkoutFormSchema.safeParse({...fixture,phone:"+49",phoneCountry:"DE"}).success,false);
});
