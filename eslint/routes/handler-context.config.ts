const elysia = "[source.value=/^elysia(?:\\/context)?$/]";

export const handlerContext = {
    selector: [
        `ImportDeclaration${elysia} > ImportSpecifier[imported.name='Context']`,
        `ImportDeclaration${elysia} > ImportNamespaceSpecifier`,
        `TSImportType${elysia}[qualifier.name='Context']`,
    ].join(", "),
    message:
        "Keep Elysia Context in _router.ts. Pass the native Request or validated inputs to the handler.",
};
