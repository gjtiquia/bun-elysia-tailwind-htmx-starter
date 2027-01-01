// Check the type names at the wiring point, not the names of SDK types or local variables.
export const serviceNames = {
    selector:
        "TSInterfaceDeclaration[id.name='Services'] > TSInterfaceBody > TSPropertySignature" +
        "[typeAnnotation.typeAnnotation.type='TSTypeReference']" +
        ":not([typeAnnotation.typeAnnotation.typeName.name=/Service$/], [typeAnnotation.typeAnnotation.typeName.right.name=/Service$/])",
    message:
        "Use a Service suffix for dependencies in Services, e.g. readonly db: DatabaseService.",
};
