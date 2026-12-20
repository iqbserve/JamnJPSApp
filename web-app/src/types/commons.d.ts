/* Authored by iqbserve.de */


/**
 * Standard properties object with string values.
 */
export type SimpleProperties = Record<string, string>;

/**
 * Properties object with json type values
 */
export type ExtendedProperties = Record<string, string | number | boolean>;

/**
 * Config object.
 */
export type ConfigObject = Record<string, string | Array<ConfigObject>>;

/**
 * JS class.
 */
export type Class<T = any> = new (...args: any[]) => T;

/**
 * ES module.
 */
export type ESModule = Record<"default", unknown>;

/**
 * A minimal user profile type abstraction.
 */
export interface UserProfile {
    username: string;
    email?: string;
    firstName?: string;
    lastName?: string;
}

/**
 * <pre>
 * Dynamic function invocation method expect a callback function with a parameter
 * that is the result of the dynamic function invocation.
 * </pre>
 * @see LazyFunction
 */
export interface DynamicFunction {
    invoke(cb: (retVal: unknown) => void): void;
}

/**
 * Extender functions expect a callback receiving the object to extend.
 */
export interface ExtenderFunction<T> {
    (obj: T): void;
}

/**
 */
export interface ValueComp {
    getValue(): string;
    setValue(val: string): void;
}

/**
 * Table cell element with custom value property for row/column identification.
 */
export interface TableCellElement extends HTMLTableCellElement {
    value?: string;
}



