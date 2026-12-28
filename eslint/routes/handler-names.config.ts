import { httpMethods } from "./http-methods";

// Uppercase route functions are HTTP methods, not a way around the Async suffix.
const invalidName = `[id.name=/^[A-Z][A-Z_0-9]*$/]:not([id.name=/^(${httpMethods.join("|")})$/])`;

export const handlerNames = {
    selector: [
        "FunctionDeclaration" + invalidName,
        "VariableDeclarator[init.type=/^(ArrowFunctionExpression|FunctionExpression)$/]" +
            invalidName,
    ].join(", "),
    message:
        "Use an HTTP method like GET or POST. Put the action or response type in the route path, or use a camelCase helper.",
};
