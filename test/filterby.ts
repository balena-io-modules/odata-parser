import * as assert from 'assert';
import { expect } from 'chai';
import type { ExpectationFn, TestFn } from './test';

type Duration = {
	negative?: boolean;
	day?: number;
	hour?: number;
	minute?: number;
	second?: number;
};

export default function (test: TestFn) {
	describe('$filter', function () {
		const operandTest = function (
			op: string,
			odataValue: string | number | boolean | null = 2,
			value: typeof odataValue | Duration = odataValue,
		) {
			const binds: Array<string | number | boolean> = [];
			if (value != null && typeof value !== 'object') {
				binds.push(value);
			}
			test(`$filter=Foo ${op} ${odataValue}`, binds, function (result) {
				it('A filter should be present', () =>
					expect(result.options.$filter).to.exist);

				it(`Filter should be an instance of '${op}'`, () => {
					expect(result.options.$filter[0]).to.equal(op);
				});

				it('lhr should be Foo', () =>
					expect(result.options.$filter[1])
						.to.have.property('name')
						.that.equals('Foo'));

				if (odataValue === null || typeof value === 'object') {
					it(`rhr should be ${value}`, () => {
						expect(result.options.$filter[2]).to.deep.equal(value);
					});
				} else {
					it('rhr should be a bind', () => {
						expect(result.options.$filter[2])
							.to.have.property('bind')
							.that.equals(0);
					});
				}
			});

			test(`$filter=${odataValue} ${op} Foo`, binds, function (result) {
				it('A filter should be present', () =>
					expect(result.options.$filter).to.exist);

				it(`Filter should be an instance of '${op}'`, () => {
					expect(result.options.$filter[0]).to.equal(op);
				});

				if (odataValue === null || typeof value === 'object') {
					it(`lhr should be ${value}`, () =>
						expect(result.options.$filter[1]).to.deep.equal(value));
				} else {
					it('lhr should be a bind', () =>
						expect(result.options.$filter[1])
							.to.have.property('bind')
							.that.equals(0));
				}

				it('rhr should be Foo', () => {
					expect(result.options.$filter[2])
						.to.have.property('name')
						.that.equals('Foo');
				});
			});
		};

		operandTest('eq');
		operandTest('ne');
		operandTest('gt');
		operandTest('ge');
		operandTest('lt');
		operandTest('le');

		operandTest('eq', 2);
		operandTest('eq', -2);
		operandTest('eq', 2.5);
		operandTest('eq', -2.5);
		operandTest('eq', '1e3', 1000);
		operandTest('eq', '-2.5E-3', -0.0025);
		operandTest('eq', '1.5e%2B2', 150);
		operandTest('eq', "'bar'", 'bar');
		operandTest('eq', "'%20'", ' ');
		operandTest('eq', "'()'", '()');
		operandTest('eq', "''''", "'");
		operandTest('eq', true);
		operandTest('eq', false);
		operandTest('eq', 'tRUe', true);
		operandTest('eq', 'FALSE', false);
		operandTest('eq', 'NaN', NaN);
		operandTest('eq', 'INF', Infinity);
		operandTest('eq', '-INF', -Infinity);
		operandTest('eq', null);

		const duration = function (obj: Duration) {
			obj.negative ??= false;
			for (const key of ['day', 'hour', 'minute', 'second'] as const) {
				obj[key] ??= undefined;
			}
			return obj;
		};

		operandTest('eq', "duration'-P1D'", duration({ negative: true, day: 1 }));
		operandTest('eq', "duration'+P1D'", duration({ day: 1 }));
		operandTest('eq', "duration'P1D'", duration({ day: 1 }));
		operandTest('eq', "duration'PT1H'", duration({ hour: 1 }));
		operandTest('eq', "duration'PT1M'", duration({ minute: 1 }));
		operandTest('eq', "duration'PT1.1S'", duration({ second: 1.1 }));
		operandTest(
			'eq',
			"duration'-P1DT2H3M4.5S'",
			duration({
				negative: true,
				day: 1,
				hour: 2,
				minute: 3,
				second: 4.5,
			}),
		);
		operandTest('eq', "duration'PT0S'", duration({ second: 0 }));
		operandTest('eq', "duration'P0D'", duration({ day: 0 }));
		operandTest('eq', "duration'P1DT0H'", duration({ day: 1, hour: 0 }));
		operandTest('eq', "duration'PT0H5M'", duration({ hour: 0, minute: 5 }));

		const date = new Date();
		const testFunc: ExpectationFn = function (result) {
			it('A filter should be present', () => {
				assert.notEqual(result.options.$filter, null);
			});

			it("Filter should be an instance of 'eq'", () => {
				assert.equal(result.options.$filter[0], 'eq');
			});

			it('lhr should be Foo', () => {
				assert.equal(result.options.$filter[1].name, 'Foo');
			});

			it('rhr should be a bind', () => {
				assert.equal(result.options.$filter[2].bind, 0);
			});
		};

		const isoDate = encodeURIComponent(date.toISOString());
		test(
			`$filter=Foo eq date'${isoDate}'`,
			[['Date', date.getTime()]],
			testFunc,
		);
		test(
			`$filter=Foo eq datetime'${isoDate}'`,
			[['Date Time', date.getTime()]],
			testFunc,
		);
		test(
			'$filter=Foo eq 2012-09-03',
			[['Date', Date.UTC(2012, 8, 3)]],
			testFunc,
		);
		test(
			'$filter=Foo eq 2012-09-03T22:09:02Z',
			[['Date Time', Date.parse('2012-09-03T22:09:02Z')]],
			testFunc,
		);
		test(
			'$filter=Foo eq 2012-09-03T23%3A59%2B01%3A00',
			[['Date Time', Date.parse('2012-09-03T23:59+01:00')]],
			testFunc,
		);
	});

	test('$filter=Price gt 5 and Price lt 10', [5, 10], function (result) {
		it('A filter should be present', () => {
			assert.notEqual(result.options.$filter, null);
		});

		it("Filter should be an instance of 'and'", () => {
			assert.equal(result.options.$filter[0], 'and');
		});

		it('Left hand side should be Price gt $0', function () {
			const lhs = result.options.$filter[1];
			expect(lhs[0]).to.equal('gt');
			expect(lhs[1]).to.have.property('name').that.equals('Price');
			expect(lhs[2]).to.have.property('bind').that.equal(0);
		});

		it('Right hand side should be less than $1', function () {
			const rhs = result.options.$filter[2];
			assert.equal(rhs[0], 'lt');
			assert.equal(rhs[1].name, 'Price');
			assert.equal(rhs[2].bind, 1);
		});
	});

	test('$filter=Price eq 5 or Price eq 10', [5, 10], function (result) {
		it('A filter should be present', () => {
			assert.notEqual(result.options.$filter, null);
		});

		it("Filter should be an instance of 'or'", () => {
			assert.equal(result.options.$filter[0], 'or');
		});

		it('Left hand side should be Price eq $0', function () {
			const lhs = result.options.$filter[1];
			assert.equal(lhs[0], 'eq');
			assert.equal(lhs[1].name, 'Price');
			assert.equal(lhs[2].bind, 0);
		});

		it('Right hand side should be less than $1', function () {
			const rhs = result.options.$filter[2];
			assert.equal(rhs[0], 'eq');
			assert.equal(rhs[1].name, 'Price');
			assert.equal(rhs[2].bind, 1);
		});
	});

	test('$filter=Published', function (result) {
		it('A filter should be present', () => {
			assert.notEqual(result.options.$filter, null);
		});

		it("value should be 'Published'", () => {
			assert.equal(result.options.$filter.name, 'Published');
		});
	});

	test('$filter=not Published', function (result) {
		it('A filter should be present', () => {
			assert.notEqual(result.options.$filter, null);
		});

		it("Filter should be an instance of 'not'", () => {
			assert.equal(result.options.$filter[0], 'not');
		});

		it("value should be 'Published'", () => {
			assert.equal(result.options.$filter[1].name, 'Published');
		});
	});

	test('$filter=not (Price gt 5)', [5], function (result) {
		it('A filter should be present', () => {
			assert.notEqual(result.options.$filter, null);
		});

		it("Filter should be an instance of 'not'", () => {
			assert.equal(result.options.$filter[0], 'not');
		});

		it('Value should be Price gt $0', function () {
			const rhs = result.options.$filter[1];
			assert.equal(rhs[0], 'gt');
			assert.equal(rhs[1].name, 'Price');
			assert.equal(rhs[2].bind, 0);
		});
	});

	test('$filter=not Price gt 5', [5], function (result) {
		it('A filter should be present', () => {
			assert.notEqual(result.options.$filter, null);
		});

		it("Filter should be an instance of 'gt'", () => {
			assert.equal(result.options.$filter[0], 'gt');
		});

		it('Value should be Price gt $0', function () {
			const [, op1, op2] = result.options.$filter;
			assert.equal(op1[0], 'not');
			assert.equal(op1[1].name, 'Price');
			assert.equal(op2.bind, 0);
		});
	});

	test(
		'$filter=Price in (1, 2, 3)',
		[
			[
				'List',
				[
					['Real', 1],
					['Real', 2],
					['Real', 3],
				],
			],
		],
		function (result) {
			it('A filter should be present', () => {
				assert.notEqual(result.options.$filter, null);
			});

			it("Filter should be an instance of 'eqany'", () => {
				assert.equal(result.options.$filter[0], 'eqany');
			});

			it('lhr should be Price', () => {
				assert.equal(result.options.$filter[1].name, 'Price');
			});

			it('rhr should be [ $1 ]', function () {
				assert.equal(result.options.$filter[2].bind, 0);
			});
		},
	);

	test(
		'$filter=Price in ((1), ((2)), (((3))))',
		[
			[
				'List',
				[
					['Real', 1],
					['Real', 2],
					['Real', 3],
				],
			],
		],
		function (result) {
			it('A filter should be present', () => {
				assert.notEqual(result.options.$filter, null);
			});

			it("Filter should be an instance of 'eqany'", () => {
				assert.equal(result.options.$filter[0], 'eqany');
			});

			it('lhr should be Price', () => {
				assert.equal(result.options.$filter[1].name, 'Price');
			});

			it('rhr should be [ $1 ]', function () {
				assert.equal(result.options.$filter[2].bind, 0);
			});
		},
	);

	test(
		"$filter=Price in ('a', 'b', 'c')",
		[
			[
				'List',
				[
					['Text', 'a'],
					['Text', 'b'],
					['Text', 'c'],
				],
			],
		],
		function (result) {
			it('A filter should be present', () => {
				assert.notEqual(result.options.$filter, null);
			});

			it("Filter should be an instance of 'eqany'", () => {
				assert.equal(result.options.$filter[0], 'eqany');
			});

			it('lhr should be Price', () => {
				assert.equal(result.options.$filter[1].name, 'Price');
			});

			it('rhr should be [ $1 ]', function () {
				assert.equal(result.options.$filter[2].bind, 0);
			});
		},
	);

	test(
		'$filter=Price in (1, 2, null, 3, null)',
		[['List', [['Real', 1], ['Real', 2], ['Null'], ['Real', 3], ['Null']]]],
		function (result) {
			it('A filter should be present', () => {
				assert.notEqual(result.options.$filter, null);
			});

			it("Filter should be an instance of 'eqany'", () => {
				assert.equal(result.options.$filter[0], 'eqany');
			});

			it('lhr should be Price', () => {
				assert.equal(result.options.$filter[1].name, 'Price');
			});

			it('rhr should be [ $1 ]', function () {
				assert.equal(result.options.$filter[2].bind, 0);
			});
		},
	);

	test('$filter=Price in (null)', [['List', [['Null']]]], function (result) {
		it('A filter should be present', () => {
			assert.notEqual(result.options.$filter, null);
		});

		it("Filter should be an instance of 'eqany'", () => {
			assert.equal(result.options.$filter[0], 'eqany');
		});

		it('lhr should be Price', () => {
			assert.equal(result.options.$filter[1].name, 'Price');
		});

		it('rhr should be [ $1 ]', function () {
			assert.equal(result.options.$filter[2].bind, 0);
		});
	});

	test(
		"$filter=Price in ( 'a' , 1 ,true,null )",
		[['List', [['Text', 'a'], ['Real', 1], ['Boolean', true], ['Null']]]],
		function (result) {
			it('should allow whitespace around the list items', () => {
				expect(result.options.$filter).to.deep.equal([
					'eqany',
					{ name: 'Price' },
					{ bind: 0 },
				]);
			});
		},
	);

	test(
		'$filter=Price eq 1 or Price in (2, 3) or Price eq 4',
		[
			1,
			[
				'List',
				[
					['Real', 2],
					['Real', 3],
				],
			],
			4,
		],
		function (result) {
			it('should number the binds either side of the list in order', () => {
				expect(result.options.$filter).to.deep.equal([
					'or',
					['eq', { name: 'Price' }, { bind: 0 }],
					['eqany', { name: 'Price' }, { bind: 1 }],
					['eq', { name: 'Price' }, { bind: 2 }],
				]);
			});
		},
	);

	test('$filter=Price add 5 gt 10', [5, 10], function (result) {
		it('A filter should be present', () => {
			assert.notEqual(result.options.$filter, null);
		});

		it("Filter should be an instance of 'gt'", () => {
			assert.equal(result.options.$filter[0], 'gt');
		});

		it('lhr should be Price add $0', function () {
			const rhs = result.options.$filter[1];
			assert.equal(rhs[0], 'add');
			assert.equal(rhs[1].name, 'Price');
			assert.equal(rhs[2].bind, 0);
		});

		it('rhr should be $1', () => {
			assert.equal(result.options.$filter[2].bind, 1);
		});
	});

	test('$filter=Price sub 5 gt 10', [5, 10], function (result) {
		it('A filter should be present', () => {
			assert.notEqual(result.options.$filter, null);
		});

		it("Filter should be an instance of 'gt'", () => {
			assert.equal(result.options.$filter[0], 'gt');
		});

		it('lhr should be Price sub $0', function () {
			const rhs = result.options.$filter[1];
			assert.equal(rhs[0], 'sub');
			assert.equal(rhs[1].name, 'Price');
			assert.equal(rhs[2].bind, 0);
		});

		it('rhr should be $1', () => {
			assert.equal(result.options.$filter[2].bind, 1);
		});
	});

	test('$filter=Price add 5 add 10 gt 20', [5, 10, 20], function (result) {
		it('should nest a repeated arithmetic operator as binary operations', () => {
			expect(result.options.$filter).to.deep.equal([
				'gt',
				['add', ['add', { name: 'Price' }, { bind: 0 }], { bind: 1 }],
				{ bind: 2 },
			]);
		});
	});

	test('$filter=Price sub 5 sub 10 gt 20', [5, 10, 20], function (result) {
		it('should nest a repeated non-associative operator left to right', () => {
			expect(result.options.$filter).to.deep.equal([
				'gt',
				['sub', ['sub', { name: 'Price' }, { bind: 0 }], { bind: 1 }],
				{ bind: 2 },
			]);
		});
	});

	test(
		'$filter=Price eq 5 or Price eq 10 or Price eq 15',
		[5, 10, 15],
		function (result) {
			it('should merge a repeated or into a single node', () => {
				expect(result.options.$filter).to.deep.equal([
					'or',
					['eq', { name: 'Price' }, { bind: 0 }],
					['eq', { name: 'Price' }, { bind: 1 }],
					['eq', { name: 'Price' }, { bind: 2 }],
				]);
			});
		},
	);

	test('$filter=Price mul 5 gt 10', [5, 10], function (result) {
		it('A filter should be present', () => {
			assert.notEqual(result.options.$filter, null);
		});

		it("Filter should be an instance of 'gt'", () => {
			assert.equal(result.options.$filter[0], 'gt');
		});

		it('lhr should be Price add $0', function () {
			const lhs = result.options.$filter[1];
			assert.equal(lhs[0], 'mul');
			assert.equal(lhs[1].name, 'Price');
			assert.equal(lhs[2].bind, 0);
		});

		it('rhr should be $1', () => {
			assert.equal(result.options.$filter[2].bind, 1);
		});
	});

	test('$filter=Price div Price mul 5 gt 10', [5, 10], function (result) {
		it('A filter should be present', () => {
			assert.notEqual(result.options.$filter, null);
		});

		it("Filter should be an instance of 'gt'", () => {
			assert.equal(result.options.$filter[0], 'gt');
		});

		const lexpr = result?.options?.$filter?.[1];

		it('should be Price div {expr}', function () {
			assert.equal(lexpr[0], 'div');
			assert.equal(lexpr[1].name, 'Price');
		});

		it('should be Price mul $0', function () {
			assert.equal(lexpr[2][0], 'mul');
			assert.equal(lexpr[2][1].name, 'Price');
			assert.equal(lexpr[2][2].bind, 0);
		});

		it('rhr should be $1', () => {
			assert.equal(result.options.$filter[2].bind, 1);
		});
	});

	test('$filter=(Price div Price) mul 5 gt 10', [5, 10], function (result) {
		it('A filter should be present', () => {
			assert.notEqual(result.options.$filter, null);
		});

		it("Filter should be an instance of 'gt'", () => {
			assert.equal(result.options.$filter[0], 'gt');
		});

		const lexpr = result?.options?.$filter?.[1];

		it('should be {expr} mul $0', function () {
			assert.equal(lexpr[0], 'mul');
			assert.equal(lexpr[2].bind, 0);
		});

		it('should be {Price div Price}', function () {
			assert.equal(lexpr[1][0], 'div');
			assert.equal(lexpr[1][1].name, 'Price');
			assert.equal(lexpr[1][2].name, 'Price');
		});

		it('rhr should be $1', () => {
			assert.equal(result.options.$filter[2].bind, 1);
		});
	});

	test('$filter=Products/$count eq 10', [10], function (result) {
		it('A filter should be present', () => {
			assert.notEqual(result.options.$filter, null);
		});

		it("Filter should be an instance of 'eq'", () => {
			assert.equal(result.options.$filter[0], 'eq');
		});

		it('lhr should be Foo', function () {
			expect(result.options.$filter[1])
				.to.have.property('name')
				.that.equals('Products');
			expect(result.options.$filter[1])
				.to.have.property('count')
				.that.equals(true);
		});

		it('rhr should be $0', () => {
			assert.equal(result.options.$filter[2].bind, 0);
		});
	});

	test(
		'$filter=Products/$count($filter=Price lt 5) ge 1',
		[5, 1],
		function (result) {
			it('A filter should be present', () => {
				assert.notEqual(result.options.$filter, null);
			});

			it("Filter should be an instance of 'ge'", () => {
				assert.equal(result.options.$filter[0], 'ge');
			});

			it('lhr should have the Product count', function () {
				expect(result.options.$filter[1])
					.to.have.property('name')
					.that.equals('Products');
				expect(result.options.$filter[1])
					.to.have.property('count')
					.that.equals(true);
			});

			it('count options are present on the Product count', () => {
				assert.notEqual(result.options.$filter[1].options, null);
			});

			it('A filter should be present on the Product count lhs', () => {
				assert.notEqual(result.options.$filter[1].options.$filter, null);
			});

			it(`has a Product count filter that is an instance of 'lt'`, () => {
				assert.equal(result.options.$filter[1].options.$filter[0], 'lt');
			});

			it(`has an lhs on the Product count filter that is 'Price'`, () => {
				expect(result.options.$filter[1].options.$filter[1])
					.to.have.property('name')
					.that.equals('Price');
			});

			it(`has an rhs on the Product count filter that is $0`, () => {
				expect(result.options.$filter[1].options.$filter[2])
					.to.have.property('bind')
					.that.equals(0);
			});

			it('rhr should be $1', () => {
				assert.equal(result.options.$filter[2].bind, 1);
			});
		},
	);

	test(
		'$filter=Products/$count($filter=Price gt 5 and Price lt 10) ge 1',
		[5, 10, 1],
		function (result) {
			it('A filter should be present', () => {
				assert.notEqual(result.options.$filter, null);
			});

			it("Filter should be an instance of 'ge'", () => {
				assert.equal(result.options.$filter[0], 'ge');
			});

			it('lhr should have the Product count', function () {
				expect(result.options.$filter[1]).to.have.property('name', 'Products');
				expect(result.options.$filter[1]).to.have.property('count', true);
			});

			it('count options are present on the Product count', () => {
				assert.notEqual(result.options.$filter[1].options, null);
			});

			it('A filter should be present on the Product count lhs', () => {
				assert.notEqual(result.options.$filter[1].options.$filter, null);
			});

			it(`has a Product count filter that is an instance of 'and'`, () => {
				assert.equal(result.options.$filter[1].options.$filter[0], 'and');
			});

			it(`has an lhs on the 'and' of the Product count filter that is Price gt $0`, () => {
				const filter = result.options.$filter[1].options.$filter[1];
				assert.equal(filter[0], 'gt');
				expect(filter[1]).to.have.property('name', 'Price');
				expect(filter[2]).to.have.property('bind', 0);
			});

			it(`has an lhs on the 'and' of the Product count filter that is Price lt $1`, () => {
				const filter = result.options.$filter[1].options.$filter[2];
				assert.equal(filter[0], 'lt');
				expect(filter[1]).to.have.property('name', 'Price');
				expect(filter[2]).to.have.property('bind', 1);
			});

			it('rhr should be $2', () => {
				assert.equal(result.options.$filter[2].bind, 2);
			});
		},
	);

	test("$filter=note eq 'foobar'", ['foobar'], function (result) {
		it('A filter should be present', () => {
			assert.notEqual(result.options.$filter, null);
		});

		it("Filter should be an instance of 'eq'", () => {
			assert.equal(result.options.$filter[0], 'eq');
		});

		it('lhr should be Foo', () =>
			expect(result.options.$filter[1])
				.to.have.property('name')
				.that.equals('note'));

		it('rhr should be $0', () => {
			assert.equal(result.options.$filter[2].bind, 0);
		});
	});

	test('$filter=nullable eq trueish', function (result) {
		it('should parse names that start with null/true as properties', () => {
			expect(result.options.$filter).to.deep.equal([
				'eq',
				{ name: 'nullable' },
				{ name: 'trueish' },
			]);
		});
	});

	test('$filter=falsey/nullable eq null', function (result) {
		it('should parse paths that start with false/null as properties', () => {
			expect(result.options.$filter).to.deep.equal([
				'eq',
				{ name: 'falsey', property: { name: 'nullable' } },
				null,
			]);
		});
	});

	test('$filter=Foo eq true and Bar eq false', [true, false], (result) => {
		it('should still parse true/false followed by whitespace as booleans', () => {
			expect(result.options.$filter).to.deep.equal([
				'and',
				['eq', { name: 'Foo' }, { bind: 0 }],
				['eq', { name: 'Bar' }, { bind: 1 }],
			]);
		});
	});

	const methodTest =
		(args: string, binds: any[], argsTest: (args: any[]) => void) =>
		(methodName: string, expectFailure = false) => {
			test(
				`$filter=${methodName}(${args}) eq 'cake'`,
				[...binds, 'cake'],
				function (result) {
					if (expectFailure) {
						it("Should fail because it's invalid", () => {
							expect(result).to.be.instanceOf(Error);
						});
						return;
					}

					it('A filter should be present', () => {
						assert.notEqual(result.options.$filter, null);
					});

					it("Filter should be an instance of 'eq'", () => {
						assert.equal(result.options.$filter[0], 'eq');
					});

					it('lhs should be a call', () => {
						assert.equal(result.options.$filter[1][0], 'call');
					});

					it(`lhs should be ${methodName} with correct args`, function () {
						assert.equal(result.options.$filter[1][1].method, methodName);
						argsTest(result.options.$filter[1][1].args);
					});

					it('rhs should be bound to the last arg', () => {
						assert.equal(result.options.$filter[2].bind, binds.length);
					});
				},
			);
		};

	const methodTestWithThreeArgs = methodTest(
		"'alfred', Product, 2",
		['alfred', 2],
		function (argsResult) {
			assert.equal(argsResult[0].bind, 0);
			assert.equal(argsResult[1].name, 'Product');
			assert.equal(argsResult[2].bind, 1);
		},
	);

	const methodTestWithTwoArgs = methodTest(
		"'alfred', Product",
		['alfred'],
		function (argsResult) {
			assert.equal(argsResult[0].bind, 0);
			assert.equal(argsResult[1].name, 'Product');
		},
	);

	const methodTestWithOneArg = methodTest(
		"'alfred'",
		['alfred'],
		(argsResult) => {
			assert.equal(argsResult[0].bind, 0);
		},
	);

	const methodTestWithZeroArg = methodTest('', [], (argsResult) => {
		assert.equal(argsResult.length, 0);
	});

	methodTestWithTwoArgs('contains');
	methodTestWithTwoArgs('endswith');
	methodTestWithTwoArgs('startswith');
	methodTestWithOneArg('length');
	methodTestWithTwoArgs('indexof');
	methodTestWithTwoArgs('substring');
	methodTestWithThreeArgs('substring');
	methodTestWithOneArg('tolower');
	methodTestWithOneArg('toupper');
	methodTestWithOneArg('trim');
	methodTestWithTwoArgs('concat');
	methodTestWithOneArg('year');
	methodTestWithOneArg('month');
	methodTestWithOneArg('day');
	methodTestWithOneArg('hour');
	methodTestWithOneArg('minute');
	methodTestWithOneArg('second');
	methodTestWithOneArg('fractionalseconds');
	methodTestWithOneArg('date');
	methodTestWithOneArg('time');
	methodTestWithOneArg('totaloffsetminutes');
	methodTestWithZeroArg('now');
	methodTestWithZeroArg('maxdatetime');
	methodTestWithZeroArg('mindatetime');
	methodTestWithOneArg('totalseconds');
	methodTestWithOneArg('round');
	methodTestWithOneArg('floor');
	methodTestWithOneArg('ceiling');
	methodTestWithOneArg('isof');
	methodTestWithTwoArgs('isof');
	methodTestWithOneArg('cast');
	methodTestWithTwoArgs('cast');
	methodTestWithTwoArgs('substringof');
	methodTestWithThreeArgs('replace');

	/* Not sure about whether I want this or not - up to you but it's here
	methodTestWithThreeArgs('substringof', true)
	methodTestWithThreeArgs('endswith', true)
	methodTestWithThreeArgs('startswith', true)
	methodTestWithTwoArgs('length', true)
	methodTestWithThreeArgs('indexof', true)
	*/

	const lambdaTest = function (methodName: string) {
		const lambdaAsserts = function (lambda: any, alias = 'd') {
			it('where it is a lambda', () => {
				assert.notEqual(lambda, null);
			});

			it(`of type '${methodName}'`, () => {
				assert.equal(lambda.method, methodName);
			});

			it(`with the element identified by '${alias}'`, () => {
				assert.equal(lambda.identifier, alias);
			});

			it('and an expression that is d/name', function () {
				assert.equal(lambda.expression[1].name, alias);
				assert.equal(lambda.expression[1].property.name, 'name');
				assert.equal(lambda.expression[1].property.property, null);
			});

			it("'eq'", () => {
				assert.equal(lambda.expression[0], 'eq');
			});

			it('$0', () => {
				assert.equal(lambda.expression[2].bind, 0);
			});
		};

		test(
			`$filter=child/${methodName}(d:d/name eq 'cake')`,
			['cake'],
			function (result) {
				it('A filter should be present', () => {
					assert.notEqual(result.options.$filter, null);
				});

				it('Filter should be on the child resource', () => {
					assert.equal(result.options.$filter.name, 'child');
				});

				lambdaAsserts(result?.options?.$filter?.lambda);
			},
		);

		test(
			`$filter=child/${methodName}(long_name:long_name/name eq 'cake')`,
			['cake'],
			function (result) {
				it('A filter should be present', () => {
					assert.notEqual(result.options.$filter, null);
				});

				it('Filter should be on the child resource', () => {
					assert.equal(result.options.$filter.name, 'child');
				});

				lambdaAsserts(result?.options?.$filter?.lambda, 'long_name');
			},
		);

		test(
			`$filter=child/${methodName}( d : d/name eq 'cake' )`,
			['cake'],
			function (result) {
				it('Filter should be on the child resource', () => {
					assert.equal(result.options.$filter.name, 'child');
				});

				lambdaAsserts(result?.options?.$filter?.lambda);
			},
		);

		test(
			`$filter=child/grandchild/${methodName}(d:d/name eq 'cake')`,
			['cake'],
			function (result) {
				it('A filter should be present', () => {
					assert.notEqual(result.options.$filter, null);
				});

				it('Filter should be on the child/grandchild resource', function () {
					assert.equal(result.options.$filter.name, 'child');
					assert.notEqual(result.options.$filter.property, null);
					assert.equal(result.options.$filter.property.name, 'grandchild');
				});

				lambdaAsserts(result?.options?.$filter?.property?.lambda);
			},
		);
	};

	lambdaTest('any');
	lambdaTest('all');

	test('$filter=child/canAccess(test)', [], function (result) {
		it('A filter should be present', () => {
			assert.notEqual(result.options.$filter, null);
		});

		it('Filter should be on the child resource', () => {
			assert.equal(result.options.$filter.name, 'child');
		});

		it('Filter should show the canAccess method', function () {
			expect(result.options.$filter).to.have.property('method');
			expect(result.options.$filter.method[0]).to.equal('call');
			expect(result.options.$filter.method[1])
				.to.have.property('method')
				.that.equals('canAccess');
		});
	});
}
