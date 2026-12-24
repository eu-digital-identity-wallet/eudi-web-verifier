import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SimpleChange } from '@angular/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { PresentationOptionsDcApiComponent } from './presentation-options-dc-api.component';
import { DefaultDCApiPresentationOptions } from '@app/core/models/TransactionInitializationRequest';

describe('PresentationOptionsDcApiComponent', () => {
  let component: PresentationOptionsDcApiComponent;
  let fixture: ComponentFixture<PresentationOptionsDcApiComponent>;

  beforeEach(async () => {
    // The component mutates the shared default options object; restore it for test isolation.
    DefaultDCApiPresentationOptions.protocol = 'openid4vp';
    // Expose the DC API global so the toggle group renders (dcApiSupported === true).
    (globalThis as any).DigitalCredential = {};

    await TestBed.configureTestingModule({
      imports: [PresentationOptionsDcApiComponent],
      providers: [provideNoopAnimations()],
    })
    .compileComponents();

    fixture = TestBed.createComponent(PresentationOptionsDcApiComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    delete (globalThis as any).DigitalCredential;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should default the presentation protocol to openid4vp', () => {
    expect(component.protocolControl.value).toBe('openid4vp');
  });

  it('should emit the changed protocol when the toggle changes', () => {
    const spy = spyOn(component.optionsChanged, 'emit');
    component.protocolControl.setValue('org-iso-mdoc');
    component.handleProtocolChange('org-iso-mdoc');
    expect(spy).toHaveBeenCalledWith({
      type: 'dc-api',
      options: jasmine.objectContaining({ protocol: 'org-iso-mdoc' }),
    });
  });

  it('should disable the ISO 18013-5 toggle when isoProtocolDisabled is true', () => {
    component.isoProtocolDisabled = true;
    fixture.detectChanges();
    const toggles = fixture.nativeElement.querySelectorAll('mat-button-toggle');
    expect(toggles.length).toBe(2);
    expect(toggles[0].classList.contains('mat-button-toggle-disabled')).toBe(false);
    expect(toggles[1].classList.contains('mat-button-toggle-disabled')).toBe(true);
  });

  it('should revert the protocol to openid4vp when the ISO protocol becomes disabled while selected', () => {
    const spy = spyOn(component.optionsChanged, 'emit');
    component.protocolControl.setValue('org-iso-mdoc');
    component.isoProtocolDisabled = true;
    component.ngOnChanges({
      isoProtocolDisabled: new SimpleChange('isoProtocolDisabled', false, true),
    });

    expect(component.protocolControl.value).toBe('openid4vp');
    expect(spy).toHaveBeenCalledWith({
      type: 'dc-api',
      options: jasmine.objectContaining({ protocol: 'openid4vp' }),
    });
  });

  it('should not revert the protocol when the ISO protocol becomes disabled while openid4vp is selected', () => {
    const spy = spyOn(component.optionsChanged, 'emit');
    // protocolControl is 'openid4vp' by default; no setValue so no valueChange fires.
    component.isoProtocolDisabled = true;
    component.ngOnChanges({
      isoProtocolDisabled: new SimpleChange('isoProtocolDisabled', false, true),
    });

    expect(component.protocolControl.value).toBe('openid4vp');
    expect(spy).not.toHaveBeenCalled();
  });
});
