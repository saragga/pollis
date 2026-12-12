/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

declare module 'vscode' {

	export interface AuthenticationSessionAccountInformation {
		/**
		 * The picture of the account, such as its avatar at the provider, shown on the Accounts button
		 * when `workbench.accounts.showAvatar` is on.
		 */
		readonly icon?: Uri;
	}
}
