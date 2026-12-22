import type { ExpectationFn } from './test';
import resourceTest from './test';
const { raw: test } = resourceTest;
import assert from 'assert';
import { expect } from 'chai';
import { SyntaxError } from '../odata-parser';

const checkResource = (result: unknown, expected: string) => {
	expect(result).to.have.property('resource').that.equals(expected);
};

const checkKeyBind: ExpectationFn = (result) =>
	it('should have the key specified for the source', () => {
		expect(result)
			.to.have.property('key')
			.that.has.property('bind')
			.that.equals(0);
	});

const checkNamedKeyBind: ExpectationFn = (result) =>
	it('should have the key specified for the source', () => {
		expect(result)
			.to.have.property('key')
			.that.has.property('id')
			.that.has.property('bind')
			.that.equals(0);
	});

const checkKeyParam = (result: unknown, paramAlias: string) =>
	it('should have the key specified for the source', () => {
		expect(result)
			.to.have.property('key')
			.that.has.property('bind')
			.that.equals(paramAlias);
	});

const checkNamedKeyParam = (result: unknown, paramAlias: string) =>
	it('should have the key specified for the source', () => {
		expect(result)
			.to.have.property('key')
			.that.has.property('id')
			.that.has.property('bind')
			.that.equals(paramAlias);
	});

describe('Resource Parsing', function () {
	test('/', (result) => {
		it('Service root should point to $serviceroot', () => {
			checkResource(result, '$serviceroot');
		});
	});

	test('/$metadata', (result) => {
		it('$metadata should point to $metadata', () => {
			checkResource(result, '$metadata');
		});
	});

	test('/model', (result) => {
		it('should have the resource specified', () => {
			checkResource(result, 'model');
		});
	});

	test('/model?', (result) => {
		it('should allow a trailing ?', () => {
			checkResource(result, 'model');
		});
	});

	test('/model/child', (result) =>
		it('should fail, since a key needs to be specified for the first collection', () =>
			expect(result).to.be.an.instanceof(SyntaxError)));

	test('/model(1)', [1], function (result) {
		it('should have the resource specified', () => {
			checkResource(result, 'model');
		});
		checkKeyBind(result);
	});

	test("/model('TextKey')", ['TextKey'], function (result) {
		it('should have the resource specified', () => {
			checkResource(result, 'model');
		});
		checkKeyBind(result);
	});

	test(
		'/model(@id)?@id=1',
		undefined,
		undefined,
		{ '@id': 1 },
		function (result) {
			it('should have the resource specified', () => {
				checkResource(result, 'model');
			});
			checkKeyParam(result, '@id');
		},
	);

	test(
		"/model(@id)?@id='TextKey'",
		undefined,
		undefined,
		{ '@id': 'TextKey' },
		function (result) {
			it('should have the resource specified', () => {
				checkResource(result, 'model');
			});
			checkKeyParam(result, '@id');
		},
	);

	test('/model(id=1)', [1], function (result) {
		it('should have the resource specified', () => {
			checkResource(result, 'model');
		});
		checkNamedKeyBind(result);
	});

	test("/model(id='TextKey')", ['TextKey'], function (result) {
		it('should have the resource specified', () => {
			checkResource(result, 'model');
		});
		checkNamedKeyBind(result);
	});

	test(
		'/model(id=@id)?@id=1',
		undefined,
		undefined,
		{ '@id': 1 },
		function (result) {
			it('should have the resource specified', () => {
				checkResource(result, 'model');
			});
			checkNamedKeyParam(result, '@id');
		},
	);

	test(
		"/model(id=@id)?@id='TextKey'",
		undefined,
		undefined,
		{ '@id': 'TextKey' },
		function (result) {
			it('should have the resource specified', () => {
				checkResource(result, 'model');
			});
			checkNamedKeyParam(result, '@id');
		},
	);

	test('/model(a=1,b=2)', [1, 2], function (result) {
		it('should have the resource specified', () => {
			checkResource(result, 'model');
		});
		it('should have the both keys specified', function () {
			expect(result)
				.to.have.property('key')
				.that.has.property('a')
				.that.has.property('bind')
				.that.equals(0);
			expect(result)
				.to.have.property('key')
				.that.has.property('b')
				.that.has.property('bind')
				.that.equals(1);
		});
	});

	describe('Keys with boolean and date values', function () {
		const date = new Date('2012-12-03T07:16:23Z');
		const isoDate = encodeURIComponent(date.toISOString());
		const keys = [
			['true', ['Boolean', true]],
			['True', ['Boolean', true]],
			['false', ['Boolean', false]],
			[`date'${isoDate}'`, ['Date', date.getTime()]],
			[`datetime'${isoDate}'`, ['Date Time', date.getTime()]],
		] as const;
		for (const [key, bind] of keys) {
			test(`/model(${key})`, [bind], function (result) {
				it('should have the resource specified', () => {
					checkResource(result, 'model');
				});
				checkKeyBind(result);
			});

			test(`/model(id=${key})`, [bind], function (result) {
				it('should have the resource specified', () => {
					checkResource(result, 'model');
				});
				checkNamedKeyBind(result);
			});

			test(`/model(1)/child(${key})`, [1, bind], function (result) {
				checkKeyBind(result);
				it('should have the key specified for the child', () => {
					expect(result.property)
						.to.have.property('key')
						.that.deep.equals({ bind: 1 });
				});
			});

			test(
				key,
				[bind],
				{ startRule: 'ProcessRule', rule: 'KeyBind' },
				function (result) {
					it('should be a bind', () => {
						expect(result).to.deep.equal({ bind: 0 });
					});
				},
			);
		}

		test(
			`/model(a=1,b=false,c=true,d=datetime'${isoDate}')`,
			[1, false, true, ['Date Time', date.getTime()]],
			function (result) {
				it('should have all the keys specified', () => {
					expect(result)
						.to.have.property('key')
						.that.deep.equals({
							a: { bind: 0 },
							b: { bind: 1 },
							c: { bind: 2 },
							d: { bind: 3 },
						});
				});
			},
		);

		for (const name of ['nullable', 'trueish', 'false_x']) {
			test(`/model(${name}=1,b=true)`, [1, true], function (result) {
				it('should parse a key name that starts with a literal', () => {
					expect(result)
						.to.have.property('key')
						.that.deep.equals({
							[name]: { bind: 0 },
							b: { bind: 1 },
						});
				});
			});
		}

		// A null key would need a unique index with `NULLS NOT DISTINCT` to identify a single row, so it is rejected
		for (const url of [
			'/model(null)',
			'/model(id=null)',
			'/model(a=1,b=null)',
			'/model(1)/child(null)',
		]) {
			test(url, (result) => {
				it('should fail because null keys are not supported', () => {
					expect(result).to.be.an.instanceof(SyntaxError);
				});
			});
		}
		test(
			'null',
			undefined,
			{ startRule: 'ProcessRule', rule: 'KeyBind' },
			(result) => {
				it('should fail because null keys are not supported', () => {
					expect(result).to.be.an.instanceof(SyntaxError);
				});
			},
		);

		for (const key of [
			'nullx',
			'truex',
			'falsex',
			'NULL',
			"datetime'invalid'",
			"date'invalid'",
		]) {
			test(`/model(${key})`, (result) => {
				it('should fail because it is not a valid key', () => {
					expect(result).to.be.an.instanceof(SyntaxError);
				});
			});
		}
	});

	test('/model(1e3)', [1000], (result) => {
		checkKeyBind(result);
	});

	for (const key of ['1e999', '1' + '0'.repeat(400)]) {
		test(`/model(${key})`, (result) => {
			it('should fail because the number is out of range', () => {
				expect(result).to.be.an.instanceof(SyntaxError);
			});
		});
	}

	test('/model(1)/child', [1], function (result) {
		it('should have the resource specified', () => {
			checkResource(result, 'model');
		});

		checkKeyBind(result);

		it('should have the child specified', () => {
			assert.equal(result.property.resource, 'child');
		});
	});

	test('/model(1)/child/grandchild', [1], function (result) {
		it('should have the resource specified', () => {
			checkResource(result, 'model');
		});

		checkKeyBind(result);

		it('should have the child specified', () => {
			assert.equal(result.property.resource, 'child');
		});

		it('should have the grandchild specified', () => {
			assert.equal(result.property.property.resource, 'grandchild');
		});
	});

	test('/model(1)/$links/Child', [1], function (result) {
		it('should have the resource specified', () => {
			checkResource(result, 'model');
		});

		checkKeyBind(result);

		it('should have the link specified', () => {
			assert.equal(result.link.resource, 'Child');
		});
	});

	test('/method(1)/child?foo=bar', [1], function (result) {
		it('should have the resource specified', () => {
			checkResource(result, 'method');
		});

		checkKeyBind(result);

		it('should have the path specified', () => {
			assert.equal(result.property.resource, 'child');
		});

		it('should have the argument specified', () => {
			assert.equal(result.property.options.foo, 'bar');
		});
	});

	test('/model/$count/$count', (result) => {
		it('should fail because it is invalid', () => {
			assert(result instanceof SyntaxError);
		});
	});

	test('/model/$count', (result) => {
		it('should have the count specified', () => {
			assert.equal(result.count, true);
		});
	});

	test('/model(1)/child/$count', [1], function (result) {
		it('should have the resource specified', () => {
			checkResource(result, 'model');
		});

		checkKeyBind(result);

		it('should have the count specified for the child', () => {
			assert.equal(result.property.count, true);
		});
	});

	test('/model(1)/$links/child/$count', [1], function (result) {
		it('should have the resource specified', () => {
			checkResource(result, 'model');
		});

		checkKeyBind(result);

		it('should have the count specified for the linked child', () => {
			assert.equal(result.link.count, true);
		});
	});

	const filterIdCallback: ExpectationFn = function (result) {
		it('should have the resource specified', () => {
			checkResource(result, 'model');
		});

		it('should have the count specified', () => {
			assert.equal(result.count, true);
		});

		it('A filter should be present', () => {
			assert.notEqual(result.options.$filter, null);
		});

		it("Filter should be an instance of 'gt'", () => {
			assert.equal(result.options.$filter[0], 'gt');
		});

		it('lhr should be id', () => {
			assert.equal(result.options.$filter[1].name, 'id');
		});

		it('lhr should not have a property', () => {
			expect(result.options.$filter[1]).to.not.have.property('property');
		});

		it('rhr should be $0', () => {
			assert.equal(result.options.$filter[2].bind, 0);
		});
	};

	test('/model/$count?$filter=id gt 5', [5], filterIdCallback);

	test('/model/$count?$filter=id+gt+5', [5], filterIdCallback);

	test('$1', [['ContentReference', '1']], function (result) {
		it('should bind resource to Content-ID 1', () => {
			assert.equal(result.resource, result.key);
		});

		checkKeyBind(result);
	});

	test('$1/child', [['ContentReference', '1']], function (result) {
		it('should bind resource to Content-ID 1', () => {
			assert.equal(result.resource, result.key);
		});

		checkKeyBind(result);

		it('should have the child specified', () => {
			assert.equal(result.property.resource, 'child');
		});
	});

	test('/model/$count?$filter=id eq 5 or id eq 10', [5, 10], function (result) {
		it('should have the resource specified', () => {
			checkResource(result, 'model');
		});

		it('should have the count specified', () => {
			assert.equal(result.count, true);
		});

		it('A filter should be present', () => {
			assert.notEqual(result.options.$filter, null);
		});

		it("Filter should be an instance of 'or'", () => {
			assert.equal(result.options.$filter[0], 'or');
		});

		it('Left hand side should be id eq $0', function () {
			const lhs = result.options.$filter[1];
			assert.equal(lhs[0], 'eq');
			assert.equal(lhs[1].name, 'id');
			assert.equal(lhs[2].bind, 0);
		});

		it('Right hand side should be eq $1', function () {
			const rhs = result.options.$filter[2];
			assert.equal(rhs[0], 'eq');
			assert.equal(rhs[1].name, 'id');
			assert.equal(rhs[2].bind, 1);
		});
	});

	for (const item of ['Foo', 'Foo/Bar', "duration'P1D'"]) {
		resourceTest(`$filter=Price in (1, ${item})`, (result) => {
			it('should fail because `in` list items must be literals', () => {
				assert(result instanceof SyntaxError);
			});
		});
	}

	test(
		'foo eq $INVALID',
		['$INVALID'],
		{ startRule: 'ProcessRule', rule: 'FilterByExpression' },
		(result) => {
			it('should fail because it is invalid', () => {
				assert(result instanceof SyntaxError);
			});
		},
	);

	test(
		"foo eq 'valid'",
		['valid'],
		{ startRule: 'ProcessRule', rule: 'FilterByExpression' },
		function (filter) {
			it("Filter should be an instance of 'eq'", () => {
				assert.equal(filter[0], 'eq');
			});

			it('lhr should be foo', () => {
				assert.equal(filter[1].name, 'foo');
			});

			it('rhr should be $0', () => {
				assert.equal(filter[2].bind, 0);
			});
		},
	);

	resourceTest('$select=', (result) => {
		it('should fail because it is invalid', () => {
			assert(result instanceof SyntaxError);
		});
	});

	resourceTest('$expand=', (result) =>
		it('should fail because it is invalid', () => {
			assert(result instanceof SyntaxError);
		}),
	);

	resourceTest('$orderby=', (result) =>
		it('should fail because it is invalid', () => {
			assert(result instanceof SyntaxError);
		}),
	);

	resourceTest('$expand=test($select=)', (result) => {
		it('should fail because it is invalid', () => {
			assert(result instanceof SyntaxError);
		});
	});

	resourceTest('$expand=test($expand=)', (result) => {
		it('should fail because it is invalid', () => {
			assert(result instanceof SyntaxError);
		});
	});

	resourceTest('$expand=test($orderby=)', (result) => {
		it('should fail because it is invalid', () => {
			assert(result instanceof SyntaxError);
		});
	});

	describe('Names must be OData identifiers', function () {
		for (const name of ['_model', 'model_1', 'Model_Name1', 'a'.repeat(128)]) {
			test(`/${name}`, (result) => {
				it('should parse the name', () => {
					checkResource(result, name);
				});
			});
		}

		for (const url of [
			// Not allowed in an identifier
			'/model-name',
			'/model.name',
			'/model~name',
			"/mo'del",
			'/1model',
			// Longer than 128 characters
			`/${'a'.repeat(129)}`,
			// The same applies to every name
			'/model(1)/child-name',
			'/model(a-b=1)',
			"/model(date'2012-12-03'x=1)",
			'/resource?$select=a.b',
			'/resource?$expand=a~b',
			"/resource?$orderby=a'b",
			'/resource?$filter=a/b-c eq 1',
			'/resource?$filter=a/any(d-e:d-e/f eq 1)',
			'/resource?$filter=a/f-g() eq 1',
			'/resource?$filter=a eq @b-c&@b-c=1',
		]) {
			test(url, (result) => {
				it('should fail because the name is not an OData identifier', () => {
					expect(result).to.be.an.instanceof(SyntaxError);
				});
			});
		}

		// A Content-ID reference is not an identifier, it can be any unreserved characters
		test('$1a-._~', [['ContentReference', '1a-._~']], (result) => {
			checkKeyBind(result);
		});
		test("$1'", (result) => {
			it('should fail because it is not a valid Content-ID', () => {
				expect(result).to.be.an.instanceof(SyntaxError);
			});
		});
	});
});
