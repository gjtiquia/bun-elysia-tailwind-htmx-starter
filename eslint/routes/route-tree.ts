export function classifyRouteFile(filename: string) {
    const tree = /(?:^|\/)src\/routes\/(api|fragments)\//.exec(
        filename.replaceAll("\\", "/"),
    )?.[1];
    return tree ?? "pages";
}
