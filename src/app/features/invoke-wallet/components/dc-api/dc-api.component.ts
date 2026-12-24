import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Injector,
  OnInit,
  Output,
} from '@angular/core';
import { VerifierEndpointService } from '../../../../core/services/verifier-endpoint.service';
import { LocalStorageService } from '../../../../core/services/local-storage.service';
import * as constants from '@core/constants/general';
import { ACTIVE_TRANSACTION } from '@core/constants/general';
import { ActiveTransaction } from '@core/models/ActiveTransaction';
import { ConcludedTransaction } from '@core/models/ConcludedTransaction';
import { WalletResponse } from '@core/models/WalletResponse';
import { OpenLogsComponent } from '@shared/elements/open-logs/open-logs.component';
import { userAgentAllowsProtocol } from '@shared/utils/dc-api-utils';
import { DcApiDigitalCredential } from './model/DigitalCredential';
import { CommonModule } from '@angular/common';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { SharedModule } from '@shared/shared.module';
import { NavigateService } from '@core/services/navigate.service';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import {
  DcApiTransaction,
  IsoMdocDcApiTransaction,
  OpenId4VPDcApiTransaction,
  isIsoMdocDcApiTransaction,
} from '@core/models/InitializedTransaction';
import { MatButtonModule } from '@angular/material/button';
import { concatMap } from 'rxjs';
import { DCApiTransactionInitializationRequest } from '@app/core/models/TransactionInitializationRequest';

@Component({
  selector: 'vc-dc-api',
  imports: [
    CommonModule,
    SharedModule,
    MatDialogModule,
    MatIconModule,
    MatButtonModule,
    MatCardModule,
    MatDividerModule,
    MatProgressBarModule,
  ],
  templateUrl: './dc-api.component.html',
  styleUrls: ['./dc-api.component.scss'],
  providers: [VerifierEndpointService],
})
export class DcApiComponent implements OnInit {
  private readonly localStorageService!: LocalStorageService;

  readonly dialog!: MatDialog;

  transaction!: ActiveTransaction;

  @Output() transactionConcludedEvent =
    new EventEmitter<ConcludedTransaction>();

  emitTransactionConcludedEvent(concludedTransaction: ConcludedTransaction) {
    this.transactionConcludedEvent.emit(concludedTransaction);
  }

  errorMessage: string | null = null;

  constructor(
    private readonly verifierEndpointService: VerifierEndpointService,
    private readonly navigateService: NavigateService,
    private readonly injector: Injector,
    private readonly cdr: ChangeDetectorRef,
  ) {
    this.localStorageService = this.injector.get(LocalStorageService);
    this.dialog = this.injector.get(MatDialog);
  }

  ngOnInit(): void {
    this.transaction = JSON.parse(
      this.localStorageService.get(ACTIVE_TRANSACTION)!,
    );

    if (!this.transaction) {
      this.navigateService.goHome();
    } else {
      this.triggerDcApiFlow();
    }
  }

  async triggerDcApiFlow(): Promise<void> {
    const { initialized_transaction } = this.transaction;

    const transactionId = initialized_transaction.transaction_id;
    if (!initialized_transaction) {
      return;
    }

    const isIsoTransaction = isIsoMdocDcApiTransaction(initialized_transaction);

    await this.createDCApiRequest(initialized_transaction as DcApiTransaction)
      .then((req) => navigator.credentials.get(req))
      .then((credential) => {
        const { data } = credential as DcApiDigitalCredential;

        if ('error' in data) {
          const { error, error_description } = data;
          if (isIsoTransaction) {
            throw new Error(
              error_description ? `${error}: ${error_description}` : error,
            );
          }
          return this.verifierEndpointService.postDcApiErrorResponse(
            transactionId,
            error,
            error_description,
          );
        }

        const { response } = data;
        return isIsoTransaction
          ? this.verifierEndpointService.postIsoDcApiWalletResponse(
              transactionId,
              response,
            )
          : this.verifierEndpointService.postDcApiWalletResponse(
              transactionId,
              response,
            );
      })
      .then((postResponse$) =>
        postResponse$
          .pipe(
            concatMap(() =>
              this.verifierEndpointService.getWalletResponse(transactionId),
            ),
          )
          .subscribe({
            next: (res: WalletResponse) =>
              this.emitTransactionConcludedEvent(this.concludeTransaction(res)),
            error: (err) => {
              console.error(err);
              this.errorMessage = this.formatErrorMessage(err);
              this.cdr.detectChanges();
            },
          }),
      )
      .catch((err) => {
        console.error(err);
        this.errorMessage = this.formatErrorMessage(err);
        this.cdr.detectChanges();
      });
  }

  private createDCApiRequest(
    initialized_transaction: DcApiTransaction,
  ): Promise<CredentialRequestOptions> {
    if (!userAgentAllowsProtocol(initialized_transaction.protocol)) {
      return Promise.reject(
        new Error(`Protocol ${initialized_transaction.protocol} is not supported by the user agent`),
      );
    }

    if (isIsoMdocDcApiTransaction(initialized_transaction)) {
      return this.createIsoMdocDcApiRequest(initialized_transaction);
    }
    return this.createOpenId4VpDcApiRequest(initialized_transaction);
  }

  private createIsoMdocDcApiRequest(
    transaction: IsoMdocDcApiTransaction,
  ): Promise<CredentialRequestOptions> {
    return Promise.resolve({
      mediation: 'required' as const,
      digital: {
        requests: [
          {
            protocol: transaction.protocol,
            data: {
              deviceRequest: transaction.dc_api_request.deviceRequest,
              encryptionInfo: transaction.dc_api_request.encryptionInfo,
            },
          },
        ],
      },
    });
  }

  private createOpenId4VpDcApiRequest(
    transaction: OpenId4VPDcApiTransaction,
  ): Promise<CredentialRequestOptions> {
    return Promise.resolve({
      mediation: 'required' as const,
      digital: {
        requests: [
          {
            protocol: transaction.protocol,
            data: {
              request: transaction.request,
            },
          },
        ],
      },
    });
  }

  openLogs() {
    this.dialog.open(OpenLogsComponent, {
      data: {
        transactionId: this.transaction.initialized_transaction.transaction_id,
        label: 'Show Logs',
        isInspectLogs: false,
      },
    });
  }

  private formatErrorMessage(error: any): string {
    if (!error) {
      return 'An unknown error occurred while invoking the wallet.';
    }

    if (typeof error === 'string') {
      return error;
    }

    if (error?.error) {
      const body = error.error;
      if (typeof body === 'string') {
        return body;
      }
      if (body?.error) {
        return body.error;
      }
      if (body?.message) {
        return body.message;
      }
    }

    if (error.message) {
      return error.message;
    }

    try {
      return JSON.stringify(error);
    } catch {
      return String(error);
    }
  }

  private concludeTransaction(response: WalletResponse): ConcludedTransaction {
    let concludedTransaction = {
      transactionId: this.transaction.initialized_transaction.transaction_id,
      nonce: this.transaction.initialization_request.nonce,
      presentationQuery: this.transaction.initialization_request!!.dcql_query,
      walletResponse: response,
      origin: (this.transaction.initialization_request!! as DCApiTransactionInitializationRequest).origin
    };
    // Clear local storage
    this.localStorageService.remove(constants.ACTIVE_TRANSACTION);

    return concludedTransaction;
  }
}
