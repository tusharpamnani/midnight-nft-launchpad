import type * as __compactRuntime from '@midnight-ntwrk/compact-runtime';

export type Witnesses<PS> = {
}

export type ImpureCircuits<PS> = {
  mint(context: __compactRuntime.CircuitContext<PS>,
       to_0: { is_left: boolean,
               left: { bytes: Uint8Array },
               right: { bytes: Uint8Array }
             },
       tokenId_0: bigint,
       tokenURI__0: string): __compactRuntime.CircuitResults<PS, []>;
  transfer(context: __compactRuntime.CircuitContext<PS>,
           fromAddress_0: { is_left: boolean,
                            left: { bytes: Uint8Array },
                            right: { bytes: Uint8Array }
                          },
           to_0: { is_left: boolean,
                   left: { bytes: Uint8Array },
                   right: { bytes: Uint8Array }
                 },
           tokenId_0: bigint): __compactRuntime.CircuitResults<PS, []>;
  approve(context: __compactRuntime.CircuitContext<PS>,
          to_0: { is_left: boolean,
                  left: { bytes: Uint8Array },
                  right: { bytes: Uint8Array }
                },
          tokenId_0: bigint): __compactRuntime.CircuitResults<PS, []>;
  ownerOf(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, { is_left: boolean,
                                                                                                                  left: { bytes: Uint8Array
                                                                                                                        },
                                                                                                                  right: { bytes: Uint8Array
                                                                                                                         }
                                                                                                                }>;
  tokenURI(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, string>;
  balanceOf(context: __compactRuntime.CircuitContext<PS>,
            owner_0: { is_left: boolean,
                       left: { bytes: Uint8Array },
                       right: { bytes: Uint8Array }
                     }): __compactRuntime.CircuitResults<PS, bigint>;
}

export type ProvableCircuits<PS> = {
  mint(context: __compactRuntime.CircuitContext<PS>,
       to_0: { is_left: boolean,
               left: { bytes: Uint8Array },
               right: { bytes: Uint8Array }
             },
       tokenId_0: bigint,
       tokenURI__0: string): __compactRuntime.CircuitResults<PS, []>;
  transfer(context: __compactRuntime.CircuitContext<PS>,
           fromAddress_0: { is_left: boolean,
                            left: { bytes: Uint8Array },
                            right: { bytes: Uint8Array }
                          },
           to_0: { is_left: boolean,
                   left: { bytes: Uint8Array },
                   right: { bytes: Uint8Array }
                 },
           tokenId_0: bigint): __compactRuntime.CircuitResults<PS, []>;
  approve(context: __compactRuntime.CircuitContext<PS>,
          to_0: { is_left: boolean,
                  left: { bytes: Uint8Array },
                  right: { bytes: Uint8Array }
                },
          tokenId_0: bigint): __compactRuntime.CircuitResults<PS, []>;
  ownerOf(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, { is_left: boolean,
                                                                                                                  left: { bytes: Uint8Array
                                                                                                                        },
                                                                                                                  right: { bytes: Uint8Array
                                                                                                                         }
                                                                                                                }>;
  tokenURI(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, string>;
  balanceOf(context: __compactRuntime.CircuitContext<PS>,
            owner_0: { is_left: boolean,
                       left: { bytes: Uint8Array },
                       right: { bytes: Uint8Array }
                     }): __compactRuntime.CircuitResults<PS, bigint>;
}

export type PureCircuits = {
}

export type Circuits<PS> = {
  mint(context: __compactRuntime.CircuitContext<PS>,
       to_0: { is_left: boolean,
               left: { bytes: Uint8Array },
               right: { bytes: Uint8Array }
             },
       tokenId_0: bigint,
       tokenURI__0: string): __compactRuntime.CircuitResults<PS, []>;
  transfer(context: __compactRuntime.CircuitContext<PS>,
           fromAddress_0: { is_left: boolean,
                            left: { bytes: Uint8Array },
                            right: { bytes: Uint8Array }
                          },
           to_0: { is_left: boolean,
                   left: { bytes: Uint8Array },
                   right: { bytes: Uint8Array }
                 },
           tokenId_0: bigint): __compactRuntime.CircuitResults<PS, []>;
  approve(context: __compactRuntime.CircuitContext<PS>,
          to_0: { is_left: boolean,
                  left: { bytes: Uint8Array },
                  right: { bytes: Uint8Array }
                },
          tokenId_0: bigint): __compactRuntime.CircuitResults<PS, []>;
  ownerOf(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, { is_left: boolean,
                                                                                                                  left: { bytes: Uint8Array
                                                                                                                        },
                                                                                                                  right: { bytes: Uint8Array
                                                                                                                         }
                                                                                                                }>;
  tokenURI(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, string>;
  balanceOf(context: __compactRuntime.CircuitContext<PS>,
            owner_0: { is_left: boolean,
                       left: { bytes: Uint8Array },
                       right: { bytes: Uint8Array }
                     }): __compactRuntime.CircuitResults<PS, bigint>;
}

export type Ledger = {
  readonly collectionName: string;
  readonly collectionSymbol: string;
  readonly maxSupply: bigint;
  readonly currentSupply: bigint;
  readonly contractOwner: { bytes: Uint8Array };
}

export type ContractReferenceLocations = any;

export declare const contractReferenceLocations : ContractReferenceLocations;

export declare class Contract<PS = any, W extends Witnesses<PS> = Witnesses<PS>> {
  witnesses: W;
  circuits: Circuits<PS>;
  impureCircuits: ImpureCircuits<PS>;
  provableCircuits: ProvableCircuits<PS>;
  constructor(witnesses: W);
  initialState(context: __compactRuntime.ConstructorContext<PS>,
               name__0: string,
               symbol__0: string,
               maxSupply__0: bigint): __compactRuntime.ConstructorResult<PS>;
}

export declare function ledger(state: __compactRuntime.StateValue | __compactRuntime.ChargedState): Ledger;
export declare const pureCircuits: PureCircuits;
