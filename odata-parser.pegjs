{{
	// `decodeURIComponent` throws a `URIError` for malformed input such as `%ZZ`, this reports it as a parse error
	// instead, using peggy's `error` function, so callers can tell bad input apart from internal failures
	function decodeURIComponentOrError(text, error) {
		try {
			return decodeURIComponent(text);
		} catch {
			error('Malformed percent-encoding');
		}
	}

	const methods = new Map(Object.entries({
		cast: [ 1, 2 ],
		ceiling: 1,
		concat: 2,
		contains: 2,
		date: 1,
		day: 1,
		endswith: 2,
		floor: 1,
		fractionalseconds: 1,
		hour: 1,
		indexof: 2,
		isof: [ 1, 2 ],
		length: 1,
		maxdatetime: 0,
		mindatetime: 0,
		minute: 1,
		month: 1,
		now: 0,
		replace: 3,
		round: 1,
		second: 1,
		startswith: 2,
		substringof: 2,
		substring: [ 2, 3 ],
		time: 1,
		tolower: 1,
		totaloffsetminutes: 1,
		totalseconds: 1,
		toupper: 1,
		trim: 1,
		year: 1
	}));

	const operatorPrecedence = new Map(Object.entries({
		or: 0,
		and: 0,
		eq: 1,
		ne: 1,
		gt: 1,
		ge: 1,
		lt: 1,
		le: 1,
		sub: 2,
		add: 3,
		mod: 4,
		div: 5,
		mul: 6
	}));

	// v4 operator precedence
	// const operatorPrecedence = {
	// 	or: 0,
	// 	and: 1,
	// 	eq: 2,
	// 	ne: 2,
	// 	gt: 3,
	// 	ge: 3,
	// 	lt: 3,
	// 	le: 3,
	// 	add: 4,
	// 	sub: 4,
	// 	mul: 5,
	// 	div: 5,
	// 	mod: 5
	// };
}}
{
	let binds = [];
	let precedence = 0;

	function Bind(bind) {
		binds.push(bind)
		return { bind: binds.length - 1 }
	}
}

Process =
	tree:OData
	{ return { tree, binds } }

ProcessRule =
	'' {
		const tree = eval(`peg$parse${options.rule}()`);
		return {
			tree,
			binds
		}
	}

OData =
		model:PathSegment
		{ return model }
	/	'/$metadata'
		{ return { resource: '$metadata' } }
	/	'/'
		{ return { resource: '$serviceroot' } }

QueryOptions =
	options:QueryOption|1..,'&'|
	{ return Object.fromEntries(options) }

QueryOption =
		Dollar
		@(	SelectOption
		/	FilterByOption
		/	ExpandOption
		/	SortOption
		/	TopOption
		/	SkipOption
		/	CountOption
		/	InlineCountOption
		/	FormatOption
		/	ApplyOption
		)
	/	OperationParam
	/	ParameterAliasOption

Dollar '$ query options' =
		'$'
	/	'%24'

ParameterAliasOption =
	'@' name:Text '='
	value:(
		n:Number
		{ return [ 'Real', n ] }
	/	b:Boolean
		{ return [ 'Boolean', b ] }
	/	s:QuotedText
		{ return [ 'Text', s ] }
	/	Date
	)
	&{ return !binds['@' + name] }
	{
		binds['@' + name] = value
		return [ '@' + name, value ]
	}

OperationParam =
	name:Text '=' value:Text
	{ return [ name, value ] }

SortOption =
	'orderby='
	properties:SortProperty|1..,','|
	{ return [ '$orderby', { properties } ] }

SortProperty =
	property:PropertyPath
	order:(
		boundary
		@(
			'asc'
		/	'desc'
		)
	/	'' { return 'desc' }
	)
	{
		property.order = order;
		return property
	}

TopOption =
	'top='
	value:UnsignedIntegerBind
	{ return [ '$top', value ] }

SkipOption =
	'skip='
	value:UnsignedIntegerBind
	{ return [ '$skip', value ] }

InlineCountOption =
	'inlinecount='
	value:(
		'allpages'
	/	'none'
	/	Text { return '' }
	)
	{ return [ '$inlinecount', value ] }

CountOption =
	'count='
	value:Boolean
	{ return [ '$count', value ] }

ExpandOption =
	'expand='
	properties:ExpandPropertyPathList
	{ return [ '$expand', { properties } ] }

SelectOption =
	'select='
	value:(
		'*'
	/	properties:PropertyPathList
		{ return { properties } }
	)
	{ return [ '$select', value ] }


FilterByOption =
	'filter='
	expr:FilterByExpression
	{ return [ '$filter', expr ] }


ContentType =
	$(	[a-z]i+
		'/'
		[a-z]i+
		('+' [a-z]i+)?
	/	'json'
	/	'atom'
	/	'xml'
	)
FormatOption =
	'format='
	type:ContentType
	@(
		';'
		'odata.'?
		'metadata='
		metadata:(
			'none'
		/	'minimal'
		/	'full'
		)
		{ return [ '$format', { type, metadata } ] }
	/	'' { return [ '$format', type ] }
	)

// Experimental: $apply=groupby(...) support
ApplyOption =
	'apply='
	value:GroupByTransformation
	{ return [ '$apply', { groupby: value } ] }

GroupByTransformation =
	'groupby('
	spaces '(' spaces
	properties:ResourceName|1..,spaces ',' spaces|
	spaces ')'
	aggregate:(
		spaces ',' spaces
		'aggregate('
		spaces
		items:AggregateTransformItem|1..,spaces ',' spaces|
		spaces ')'
		{ return items }
	)?
	spaces ')'
	{
		const result = { properties };
		if (aggregate != null) {
			result.aggregate = aggregate;
		}
		return result;
	}

AggregateTransformItem =
	field:ResourceName
	boundary 'with' boundary
	method:(
		'average'
	/	'sum'
	/	'count'
	)
	boundary 'as' boundary
	alias:ResourceName
	{ return { field, 'with': method, as: alias } }

FilterByExpression =
	('' {
		precedence = 0;
	})
	@FilterByExpressionLoop

FilterByExpressionLoop =
	minPrecedence:(
		'' {
			return precedence;
		}
	)

	lhs:(
		x:FilterByValue
		{ return [x] }
	)

	(	op:FilterByOperand
		&{
			precedence = operatorPrecedence.get(op) + 1
			return precedence > minPrecedence
		}

		rhs:FilterByExpressionLoop
		{
			// Only `and`/`or` are associative, so only they are merged into a single node, eg `a and b and c` becomes
			// `['and', a, b, c]`. Other operators always have exactly two operands, eg `a sub b sub c` becomes
			// `['sub', ['sub', a, b], c]`, as that is all consumers read for them
			if ((op === 'and' || op === 'or') && Array.isArray(lhs[0]) && op === lhs[0][0]) {
				lhs[0].push(rhs);
			} else {
				lhs[0] = [ op, lhs[0], rhs ];
			}
		}
	/	boundary 'in' boundary
		rhs:GroupedPrimitive
		{lhs[0] = [ 'eqany', lhs[0], rhs ]}
	)*
	{ return lhs[0] }

FilterByValue =
	GroupedPrecedenceExpression
/	FilterMethodCallExpression
/	FilterNegateExpression
/	ParameterAlias
/	PrimitiveValue

PrimitiveValue =
		QuotedTextBind
	/	NumberBind
	/	BooleanBind
	/	Null
	/	DateBind
	/	Duration
	/	LambdaPropertyPath
	/	PropertyPath

GroupedPrecedenceExpression =
	'(' spaces @FilterByExpression spaces ')'

FilterByOperand =
	spaces
	@op:$[a-z]+
	&{ return operatorPrecedence.has(op) }
	boundary

FilterNegateExpression =
	spaces
	@'not'
	boundary
	@FilterByValue

GroupedPrimitive =
	'(' spaces
		values:ListPrimitive|1..,spaces ',' spaces|
		spaces
	')'
	// The whole list is a single bind, so the items are parsed as plain values rather than as binds of their own
	{ return Bind(['List', values]) }

// The items of an `in` list can only be literals, see `listExpr` in
// https://docs.oasis-open.org/odata/odata/v4.01/os/abnf/odata-abnf-construction-rules.txt
ListPrimitive =
		'(' spaces @ListPrimitive spaces ')'
	/	text:QuotedText
		{ return [ 'Text', text ] }
	/	n:Number
		{ return [ 'Real', n ] }
	/	b:Boolean
		{ return [ 'Boolean', b ] }
	/	Null
		{ return [ 'Null' ] }
	/	Date

FilterMethodCallExpression =
	methodName:$[a-z]+
	&{ return methods.has(methodName) }
	'('
		spaces
		args:FilterByExpression|0..,spaces ',' spaces|
		spaces
		&{
			const arity = methods.get(methodName);
			return args.length === arity || (Array.isArray(arity) && arity.includes(args.length))
		}
	')'
	{ return [ 'call', { args, method: methodName } ] }

LambdaMethodCall =
	name:(
		'any'
	/	'all'
	)
	'('
		spaces
		identifier:ResourceName
		spaces
		':'
		spaces
		expression:FilterByExpression
		spaces
	')'
	{ return { expression, identifier, method: name } }

ResourceMethodCall =
	methodName:ResourceName
	'('
		spaces
		args:(
			@FilterByExpression|1..,spaces ',' spaces|
			spaces
		/ '' { return [] }
		)
	')'
	{ return [ 'call', { args, method: methodName } ] }

PropertyPathList =
	PropertyPath|1..,','|
PropertyPath =
	result:(
		name:ResourceName
		{ return { name } }
	)
	( // singleNavigationExpr
		'/'
		property:PropertyPath
		{ result.property = property }
	/	( // collectionNavigationExpr
			( // collectionPathExpr
				'/$count'
				(
					'('
					(	Dollar
						option:FilterByOption
						{ result.options = Object.fromEntries([option]) }
					)
					')'
				)?
				{ result.count = true }
			)
		/	( // keyPredicate [ singleNavigationExpr ]
				(
					key:Key
					{ result.key = key }
				)
				( // singleNavigationExpr
					'/'
					property:PropertyPath
					{ result.property = property }
				)?
			)
		)
	)?
	{ return result }

ExpandPropertyPathList =
	ExpandPropertyPath|1..,','|
ExpandPropertyPath =
	result:(
		name:ResourceName
		{ return { name } }
	)
	(
		'/$count'
		{ result.count = true }
	)?
	(
		'('
		(
			options:QueryOption|1..,[&;]|
			{ result.options =  Object.fromEntries(options) }
		/ ''
		)
		')'
	)?
	(
		'/'
		next:PropertyPath
		{ result.property = next }
	)?
	{ return result }

LambdaPropertyPath =
	resource:ResourceName
	'/'
	@(	next:LambdaPropertyPath
		{ return { name: resource, property: next } }
	/	lambda:LambdaMethodCall
		{ return { name: resource, lambda } }
	/	method:ResourceMethodCall
		{ return { name: resource, method } }
	)
Key =
	'('
	@(	KeyBind
	/	keyBinds:NamedKeyBind|1..,','|
		{ return Object.fromEntries(keyBinds) }
	)
	')'
NamedKeyBind =
	name:ResourceName '=' value:KeyBind
	{ return [ name, value ] }
KeyBind =
		NumberBind
	/	QuotedTextBind
	/	BooleanBind
	/	DateBind
	// `null` is deliberately not accepted, a null key would need a unique index with `NULLS NOT DISTINCT` to identify
	// a single row
	/	ParameterAlias

Links =
	'/$links'
	@SubPathSegment

PathSegment =
	result:(
		'/'
		result:(
			resource:ResourceName
			{ return { resource } }
		)
		(
			(	key:Key
				{ result.key = key }
			)
			(	link:Links
				{result.link = link}
			/	property:SubPathSegment
				{result.property = property}
			)?
		/	'/$count'
			{result.count = true}
		)?
		{ return result }
	/	result:ContentReference
		(	link:Links
			{result.link = link}
		/	property:SubPathSegment
			{result.property = property}
		)?
		{ return result }
	)
	(	'?'
		(	options:QueryOptions
			{result.options = options}
		)?
	)?
	{ return result }
SubPathSegment =
	'/'
	result:(
		resource: ResourceName
		{ return { resource } }
	)
	// Really this is only optional if the multiplicity from the previous segment to this segment is at most 1
	(	key:Key
		{ result.key = key }
	)?
	(	'/$links'
		link:SubPathSegment
		{result.link = link}
	/	property:SubPathSegment
		{result.property = property}
	)?
	('/$count'
		{result.count = true}
	)?
	(	'?'
		(	options:QueryOptions
			{result.options = options}
		)?
	)?
	{ return result }

ResourceName =
	// `odataIdentifier` in the OData ABNF: a letter or `_`, then at most 127 letters, digits or `_`. The ABNF also allows
	// non-ASCII Unicode letters, but model names are ASCII
	$([a-zA-Z_] [a-zA-Z0-9_]|0..127|)

Number =
	sign:Sign
	d:$(
		[0-9]+
		(
			'.'
			[0-9]+
		)?
	)
	exponent:(
		[eE]
		exponentSign:Sign
		digits:$[0-9]+
		{ return 'e' + exponentSign + digits }
	/	''
	)
	{
		const n = Number(sign + d + exponent);
		// Reject numbers too large to represent, eg `1e999`, rather than silently turning them into `Infinity`
		if (!Number.isFinite(n)) {
			error('Number out of range');
		}
		return n;
	}

UnsignedInteger =
	d:$[0-9]+
	{ return parseInt(d, 10) }

// The `!ResourceName` checks stop these keywords matching the start of a longer name, otherwise eg `nullable eq 1`
// would be parsed as `null` followed by `able eq 1` and fail
Null =
	'null'
	!ResourceName
	{ return null }

Boolean =
		'true'
		!ResourceName
		{ return true }
	/	'false'
		!ResourceName
		{ return false }

Duration =
	'duration'
	Apostrophe
	// Sign must appear first if it appears
	sign:Sign
	// P must always appear
	'P'
	// The order of elements is fixed (PnDTnHnMnS)
	day:(
		@DurationInteger
		'D'
	)?
	time:(
		// T must be present for time parts to be specified
		'T'
		hour:(
			@DurationInteger
			'H'
		)?
		minute:(
			@DurationInteger
			'M'
		)?
		second:(
			@DurationNumber
			'S'
		)?
		// If T is present there must be a time part.
		&{ return hour != null || minute != null || second != null }
		{
			return {
				hour: hour ?? undefined,
				minute: minute ?? undefined,
				second: second ?? undefined
			}
		}
	)?
	// There must be a duration part
	&{ return day != null || time != null }
	Apostrophe
	{ return {
		negative: sign === '-',
		day: day ?? undefined,
		hour: time?.hour,
		minute: time?.minute,
		second: time?.second,
	} }
DurationInteger =
	UnsignedInteger

DurationNumber =
	(	d:$(
			[0-9]+
			'.'
			[0-9]+
		)
		{ return Number(d) }
	/	DurationInteger
	)

Text =
	// This regex is equivalent to `(!ReservedUriComponent)`
	text:$[^:/?#\[\]@!$*&()+,;=]*
	{ return decodeURIComponentOrError(text, error) }

Sign =
		'+'
	/	'%2B'
		{ return '+' }
	/	'-'
	/	''

// TODO: This should really be done treating everything the same, but for now this hack should allow FF to work passably.
Apostrophe =
		'\''
	/	'%27'
		{ return '\'' }

QuotedText =
	Apostrophe
	text:(
		// A quick scan of multiple characters that cannot match the `Apostrophe` rule, which is the most common case (it's pretty rare for strings to contain `'`/`%`)
		$[^'%]+
	/	// Match % characters that could not be quick matched, but do not resolve to an apostrophe
		!Apostrophe
		@.
	/	// And finally match double up apostrophes which is how you escape them
		Apostrophe @Apostrophe
	)*
	Apostrophe
	{ return decodeURIComponentOrError(text.join(''), error) }

ParameterAlias =
	'@' param:ResourceName
	{ return { bind: '@' + param } }

NumberBind =
	n:Number
	{ return Bind(['Real', n]) }

UnsignedIntegerBind =
	n:UnsignedInteger
	{ return Bind(['Integer', n]) }

Date =
	type:(
		'datetime'
		{ return 'Date Time' }
	/	'date'
		{ return 'Date' }
	)
	date:(
		date:QuotedText
		{ return Date.parse(date) }
	)
	!{ return isNaN(date) }
	{ return [type, date] }

DateBind =
	d:Date
	{ return Bind(d) }

BooleanBind =
	b:Boolean
	{ return Bind(['Boolean', b]) }

ContentReference =
	'$'
	// A Content-ID is `request-id` in the OData ABNF, which is not an identifier, eg `$1`
	resource:$[a-zA-Z0-9\-._~]+
	{
		const bind = Bind(['ContentReference', resource])
		return { resource: bind, key: bind }
	}

QuotedTextBind =
	t:QuotedText
	{ return Bind(['Text', t]) }

boundary =
	(	&'('
	/	space+
	)

spaces =
	space*

space =
	(	' '
	/	'%20'
	/	'+'
	)